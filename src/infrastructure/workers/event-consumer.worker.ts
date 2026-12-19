
import { Worker, type Job } from "bullmq";
import { Redis } from "ioredis";

import { env } from "../../config/env.js";
import { logger } from "../../config/logger.js";

import {
    EVENT_QUEUE_NAME,
    type EventQueuePayload,
} from "../queue/event.queue.js";

import { deliveryQueue } from "../queue/delivery.queue.js";

import {
    eventRepository,
} from "../../modules/events/repositories/event.repository.js";

import {
    webhookRepository,
} from "../../modules/webhooks/repositories/webhook.repository.js";

import {
    deliveryRepository,
} from "../../modules/deliveries/repositories/delivery.repository.js";

import {
    workerHealthRegistry,
} from "./worker-health.registry.js";

let eventConsumerWorker: Worker<EventQueuePayload> | null = null;
let workerConnection: Redis | null = null;

async function processEvent(
    job: Job<EventQueuePayload>,
): Promise<void> {
    const { eventId } = job.data;

    if (!eventId) {
        throw new Error("Event ID is missing from queue job");
    }

    logger.info(
        { jobId: job.id, eventId },
        "Processing event",
    );

    // 1. Fetch event from MongoDB.
    const event = await eventRepository.findByIdForProcessing(eventId);

    if (!event) {
        throw new Error(`Event not found: ${eventId}`);
    }

    // 2. Find matching active webhooks.
    const matchingWebhooks =
        await webhookRepository.findActiveByEvent(
            event.userId.toString(),
            event.eventName,
        );

    if (matchingWebhooks.length === 0) {
        logger.info(
            {
                eventId,
                eventName: event.eventName,
                matchedWebhookCount: 0,
            },
            "No matching active webhooks found",
        );

        return;
    }

    logger.info(
        {
            eventId,
            eventName: event.eventName,
            matchedWebhookCount: matchingWebhooks.length,
        },
        "Matching webhooks found",
    );

    // 3. Create/retrieve delivery records and enqueue delivery jobs.
    const deliveryResults = await Promise.allSettled(
        matchingWebhooks.map(async (webhook) => {
            const delivery =
                await deliveryRepository.createIfNotExists({
                    userId: event.userId.toString(),
                    eventId: event._id.toString(),
                    webhookId: webhook._id.toString(),
                    maxAttempts: 10,
                });

            const deliveryId = delivery._id.toString();

            await deliveryQueue.add(
                "webhook.deliver",
                { deliveryId },
                {
                    jobId: `delivery-${deliveryId}`,
                },
            );

            return deliveryId;
        }),
    );

    // 4. Calculate results.
    const successfulCount = deliveryResults.filter(
        (result) => result.status === "fulfilled",
    ).length;

    const failedResults = deliveryResults.filter(
        (result): result is PromiseRejectedResult =>
            result.status === "rejected",
    );

    logger.info(
        {
            eventId,
            totalWebhooks: matchingWebhooks.length,
            successfulJobs: successfulCount,
            failedJobs: failedResults.length,
        },
        "Delivery jobs enqueued",
    );

    // 5. Throw errors so BullMQ can retry the event job.
    if (failedResults.length > 0) {
        const errors = failedResults.map((result) =>
            result.reason instanceof Error
                ? result.reason.message
                : "Unknown delivery queue error",
        );

        throw new Error(
            `Failed to enqueue delivery jobs: ${errors.join("; ")}`,
        );
    }
}

export async function startEventConsumerWorker(): Promise<void> {
    if (eventConsumerWorker) {
        logger.warn("Event consumer worker is already running");
        return;
    }

    workerHealthRegistry.markStarting("eventConsumer");

    try {
        workerConnection = new Redis(env.REDIS_URL, {
            maxRetriesPerRequest: null,
            enableReadyCheck: true,
            connectTimeout: 10000,
            retryStrategy: (times: number) =>
                Math.min(times * 500, 5000),
        });

        eventConsumerWorker = new Worker<EventQueuePayload>(
            EVENT_QUEUE_NAME,
            processEvent,
            {
                connection: workerConnection,
                concurrency: 5,
            },
        );

        eventConsumerWorker.on("ready", () => {
            workerHealthRegistry.markRunning("eventConsumer");

            logger.info("Event consumer worker is ready");
        });

        eventConsumerWorker.on("completed", (job) => {
            logger.info(
                {
                    jobId: job.id,
                    eventId: job.data.eventId,
                },
                "Event consumer job completed",
            );
        });

        eventConsumerWorker.on("failed", (job, error) => {
            logger.error(
                {
                    jobId: job?.id,
                    eventId: job?.data.eventId,
                    err: error,
                },
                "Event consumer job failed",
            );
        });

        eventConsumerWorker.on("error", (error) => {
            workerHealthRegistry.markError(
                "eventConsumer",
                error,
            );

            logger.error(
                { err: error },
                "Event consumer worker error",
            );
        });

        await eventConsumerWorker.waitUntilReady();

        workerHealthRegistry.markRunning("eventConsumer");

        logger.info("Event consumer worker started");
    } catch (error) {
        workerHealthRegistry.markError("eventConsumer", error);

        if (eventConsumerWorker) {
            const worker = eventConsumerWorker;
            eventConsumerWorker = null;

            await worker.close().catch((closeError) => {
                logger.error(
                    { err: closeError },
                    "Failed to close event consumer worker after startup failure",
                );
            });
        }

        if (workerConnection) {
            const connection = workerConnection;
            workerConnection = null;

            await connection.quit().catch((connectionError) => {
                logger.error(
                    { err: connectionError },
                    "Failed to close event consumer Redis connection after startup failure",
                );
            });
        }

        throw error;
    }
}

export async function stopEventConsumerWorker(): Promise<void> {
    if (!eventConsumerWorker) {
        return;
    }

    const worker = eventConsumerWorker;
    eventConsumerWorker = null;

    await worker.close();

    if (workerConnection) {
        const connection = workerConnection;
        workerConnection = null;

        await connection.quit();
    }

    workerHealthRegistry.markStopped("eventConsumer");

    logger.info("Event consumer worker stopped");
}
