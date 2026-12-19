
import { Worker, type Job } from "bullmq";
import { Redis } from "ioredis";

import { env } from "../../config/env.js";
import { logger } from "../../config/logger.js";

import {
  DELIVERY_QUEUE_NAME,
  deliveryQueue,
  type DeliveryQueuePayload,
} from "../queue/delivery.queue.js";

import { deliveryRepository } from "../../modules/deliveries/repositories/delivery.repository.js";
import { deliveryAttemptRepository } from "../../modules/deliveries/repositories/delivery-attempt.repository.js";
import { eventRepository } from "../../modules/events/repositories/event.repository.js";
import { webhookRepository } from "../../modules/webhooks/repositories/webhook.repository.js";
import { webhookService } from "../../modules/webhooks/services/webhook.service.js";

import { generateWebhookSignature } from "../../shared/utils/webhook-signature.util.js";
import { sendSecureWebhookRequest } from "../../shared/utils/secure-webhook-http.util.js";

import { workerHealthRegistry } from "./worker-health.registry.js";

const MAX_RETRY_DELAY_MS = 5 * 60 * 1000;
const BASE_RETRY_DELAY_MS = 1000;

const workerConnection = new Redis(env.REDIS_URL, {
  maxRetriesPerRequest: null,
  enableReadyCheck: true,
  connectTimeout: 10000,
  retryStrategy: (times: number) => Math.min(times * 500, 5000),
});

workerConnection.on("error", (error: Error) => {
  logger.error(
    { err: error },
    "Delivery worker Redis connection error",
  );
});

async function recordDeliveryAttempt(data: {
  deliveryId: string;
  userId: string;
  attemptNumber: number;
  requestUrl: string;
  responseStatusCode?: number;
  responseBody?: string;
  durationMs: number;
  error?: string;
  attemptedAt: Date;
}): Promise<void> {
  try {
    await deliveryAttemptRepository.create(data);
  } catch (error) {
    logger.error(
      {
        err: error,
        deliveryId: data.deliveryId,
        attemptNumber: data.attemptNumber,
      },
      "Failed to persist webhook delivery attempt history",
    );
  }
}

async function scheduleDeliveryRetry(
  deliveryId: string,
  lockToken: string,
  attempts: number,
  errorMessage: string,
): Promise<void> {
  const delay = Math.min(
    BASE_RETRY_DELAY_MS * 2 ** (attempts - 1),
    MAX_RETRY_DELAY_MS,
  );

  const nextAttemptAt = new Date(Date.now() + delay);

  const scheduled = await deliveryRepository.scheduleRetry(
    deliveryId,
    lockToken,
    nextAttemptAt,
    errorMessage,
  );

  if (!scheduled) {
    logger.warn(
      { deliveryId, attempts },
      "Delivery retry could not be scheduled because its lock was lost",
    );
    return;
  }

  try {
    await deliveryQueue.add(
      "webhook.deliver",
      { deliveryId },
      {
        jobId: `delivery-${deliveryId}-attempt-${attempts + 1}`,
        delay,
        attempts: 1,
      },
    );

    logger.info(
      { deliveryId, attempts, nextAttemptAt },
      "Webhook delivery retry scheduled",
    );
  } catch (error) {
    logger.error(
      { err: error, deliveryId },
      "Failed to enqueue scheduled webhook retry; dispatcher will recover it",
    );
  }
}

async function handleDeliveryFailure(
  deliveryId: string,
  lockToken: string,
  attempts: number,
  maxAttempts: number,
  errorMessage: string,
): Promise<void> {
  if (attempts >= maxAttempts) {
    const updated = await deliveryRepository.markFailed(
      deliveryId,
      lockToken,
      errorMessage,
    );

    if (!updated) {
      logger.warn(
        { deliveryId, attempts },
        "Could not mark delivery failed because its lock was lost",
      );
    } else {
      logger.error(
        { deliveryId, attempts, error: errorMessage },
        "Webhook delivery permanently failed",
      );
    }

    return;
  }

  await scheduleDeliveryRetry(
    deliveryId,
    lockToken,
    attempts,
    errorMessage,
  );
}

async function processDelivery(
  job: Job<DeliveryQueuePayload>,
): Promise<void> {
  const { deliveryId } = job.data;

  const delivery = await deliveryRepository.claimById(deliveryId);

  if (!delivery) {
    logger.info(
      { deliveryId },
      "Delivery was not claimable; skipping job",
    );
    return;
  }

  const lockToken = delivery.lockToken;

  if (!lockToken) {
    throw new Error(`Delivery lock token missing: ${deliveryId}`);
  }

  const attempts = delivery.attempts;

  // Phase 1: Prepare the HTTP request.
  let webhookUrl: string;
  let rawBody: string;
  let eventName: string;
  let signature: ReturnType<typeof generateWebhookSignature>;

  try {
    const event = await eventRepository.findByIdForProcessing(
      delivery.eventId.toString(),
    );

    if (!event) {
      await deliveryRepository.markFailed(
        deliveryId,
        lockToken,
        "Associated event could not be found",
      );
      return;
    }

    const webhook = await webhookRepository.findById(
      delivery.webhookId.toString(),
      delivery.userId.toString(),
    );

    if (!webhook || webhook.status !== "ACTIVE") {
      await deliveryRepository.markFailed(
        deliveryId,
        lockToken,
        "Webhook does not exist or is inactive",
      );
      return;
    }

    const secret = await webhookService.getWebhookSigningSecret(
      delivery.userId.toString(),
      delivery.webhookId.toString(),
    );

    webhookUrl = webhook.url;
    eventName = event.eventName;
    rawBody = JSON.stringify(event.payload);

    signature = generateWebhookSignature(rawBody, secret);
  } catch (error) {
    const errorMessage =
      error instanceof Error
        ? error.message
        : "Unknown delivery preparation error";

    logger.error(
      { err: error, deliveryId, attempts },
      "Failed to prepare webhook delivery",
    );

    try {
      await handleDeliveryFailure(
        deliveryId,
        lockToken,
        attempts,
        delivery.maxAttempts,
        errorMessage,
      );
    } catch (stateError) {
      logger.error(
        { err: stateError, deliveryId },
        "Failed to update delivery after preparation error",
      );
    }

    return;
  }

  // Phase 2: Execute the HTTP request.
  const attemptedAt = new Date();
  const startedAt = Date.now();

  let response;

  try {
    response = await sendSecureWebhookRequest({
      url: webhookUrl,
      rawBody,
      headers: {
        "Content-Type": "application/json",
        "User-Agent": "HookFlow-Webhook/1.0",
        "X-HookFlow-Event": eventName,
        "X-HookFlow-Delivery": deliveryId,
        "X-HookFlow-Timestamp": signature.timestamp,
        "X-HookFlow-Signature": signature.signature,
      },
    });
  } catch (error) {
    const errorMessage =
      error instanceof Error
        ? error.message
        : "Unknown HTTP delivery error";

    await recordDeliveryAttempt({
      deliveryId,
      userId: delivery.userId.toString(),
      attemptNumber: attempts,
      requestUrl: webhookUrl,
      durationMs: Math.max(0, Date.now() - startedAt),
      error: errorMessage,
      attemptedAt,
    });

    try {
      await handleDeliveryFailure(
        deliveryId,
        lockToken,
        attempts,
        delivery.maxAttempts,
        errorMessage,
      );
    } catch (stateError) {
      logger.error(
        { err: stateError, deliveryId, attempts },
        "Failed to update delivery after HTTP request error",
      );
    }

    return;
  }

  // Phase 3: Record the HTTP response.
  await recordDeliveryAttempt({
    deliveryId,
    userId: delivery.userId.toString(),
    attemptNumber: attempts,
    requestUrl: webhookUrl,
    responseStatusCode: response.statusCode,
    responseBody: response.body,
    durationMs: Math.max(0, Date.now() - startedAt),
    attemptedAt,
  });

  // Phase 4: Update delivery state independently of HTTP execution.
  if (response.statusCode >= 200 && response.statusCode < 300) {
    try {
      const updated = await deliveryRepository.markSucceeded(
        deliveryId,
        lockToken,
        response.statusCode,
      );

      if (!updated) {
        logger.error(
          { deliveryId, attempts, statusCode: response.statusCode },
          "HTTP delivery succeeded, but delivery state was not updated because its lock was lost",
        );
        return;
      }

      logger.info(
        {
          deliveryId,
          statusCode: response.statusCode,
          attempts,
        },
        "Webhook delivered successfully",
      );
    } catch (error) {
      // Do not schedule another HTTP request here.
      // The external endpoint has already returned success.
      logger.error(
        {
          err: error,
          deliveryId,
          attempts,
          statusCode: response.statusCode,
        },
        "HTTP delivery succeeded but MongoDB delivery-state update failed; reconciliation is required",
      );
    }

    return;
  }

  const errorMessage =
    `Webhook returned HTTP ${response.statusCode}`;

  try {
    await handleDeliveryFailure(
      deliveryId,
      lockToken,
      attempts,
      delivery.maxAttempts,
      errorMessage,
    );
  } catch (error) {
    logger.error(
      { err: error, deliveryId, attempts },
      "Failed to update delivery after non-success HTTP response",
    );
  }
}

let deliveryWorker: Worker<DeliveryQueuePayload> | null = null;
let isDeliveryWorkerStopping = false;

export async function startDeliveryWorker(): Promise<void> {
  if (deliveryWorker) {
    logger.warn("Delivery worker is already running");
    return;
  }

  if (workerConnection.status === "end") {
    throw new Error(
      "Delivery worker Redis connection has already been closed",
    );
  }

  workerHealthRegistry.markStarting("deliveryWorker");

  try {
    deliveryWorker = new Worker<DeliveryQueuePayload>(
      DELIVERY_QUEUE_NAME,
      processDelivery,
      {
        connection: workerConnection,
        concurrency: 10,
      },
    );

    deliveryWorker.on("ready", () => {
      if (!isDeliveryWorkerStopping) {
        workerHealthRegistry.markRunning("deliveryWorker");
      }

      logger.info("Webhook delivery worker is ready");
    });

    deliveryWorker.on("completed", (job) => {
      logger.info(
        { jobId: job.id },
        "Webhook delivery job completed",
      );
    });

    deliveryWorker.on("failed", (job, error) => {
      logger.error(
        { jobId: job?.id, err: error },
        "Webhook delivery job failed",
      );
    });

    deliveryWorker.on("error", (error) => {
      if (!isDeliveryWorkerStopping) {
        workerHealthRegistry.markError(
          "deliveryWorker",
          error,
        );
      }

      logger.error(
        { err: error },
        "Webhook delivery worker error",
      );
    });

    await deliveryWorker.waitUntilReady();

    workerHealthRegistry.markRunning("deliveryWorker");

    logger.info("Webhook delivery worker started");
  } catch (error) {
    workerHealthRegistry.markError("deliveryWorker", error);

    const worker = deliveryWorker;
    deliveryWorker = null;

    if (worker) {
      await worker.close().catch((closeError) => {
        logger.error(
          { err: closeError },
          "Failed to close delivery worker after startup failure",
        );
      });
    }

    if (workerConnection.status !== "close") {
      await workerConnection.quit();
    }

    throw error;
  }
}

export async function stopDeliveryWorker(): Promise<void> {
  isDeliveryWorkerStopping = true;

  const worker = deliveryWorker;
  deliveryWorker = null;

  try {
    if (worker) {
      await worker.close();
    }

    if (workerConnection.status !== "end") {
      await workerConnection.quit();
    }

    workerHealthRegistry.markStopped("deliveryWorker");

    logger.info("Webhook delivery worker stopped");
  } catch (error) {
    workerHealthRegistry.markError("deliveryWorker", error);

    logger.error(
      { err: error },
      "Failed to stop delivery worker cleanly",
    );

    throw error;
  } finally {
    isDeliveryWorkerStopping = false;
  }
}
