import { Queue } from "bullmq";
import { Redis } from "ioredis";

import { env } from "../../config/env.js";
import { logger } from "../../config/logger.js";

export const EVENT_QUEUE_NAME = "EVENT_QUEUE";

export interface EventQueuePayload {
    eventId: string;
}

const bullmqRedisConnection = new Redis(env.REDIS_URL, {
    maxRetriesPerRequest: null,
    enableReadyCheck: true,
    connectTimeout: 10000,

    retryStrategy: (times: number) => {
        const delay = Math.min(times * 500, 5000);

        logger.warn(
            { attempt: times, delay },
            "BullMQ Redis reconnecting"
        );

        return delay;
    },
});

bullmqRedisConnection.on("connect", () => {
    logger.info("BullMQ Redis connected");
});

bullmqRedisConnection.on("ready", () => {
    logger.info("BullMQ Redis ready");
});

bullmqRedisConnection.on("error", (error: Error) => {
    logger.error({ err: error }, "BullMQ Redis connection error");
});

export const eventQueue = new Queue<EventQueuePayload>(
    EVENT_QUEUE_NAME,
    {
        connection: bullmqRedisConnection,

        defaultJobOptions: {
            attempts: 5,
            backoff: {
                type: "exponential",
                delay: 1000,
            },
            removeOnComplete: {
                age: 86400,
                count: 10000,
            },
            removeOnFail: false,
        },
    }
);

eventQueue.on("error", (error: Error) => {
    logger.error({ err: error }, "Event queue error");
});

export async function closeEventQueue(): Promise<void> {
    await eventQueue.close();

    if (bullmqRedisConnection.status !== "end") {
        await bullmqRedisConnection.quit();
    }

    logger.info("Event queue closed");
}