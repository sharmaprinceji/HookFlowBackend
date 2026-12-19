
import { logger } from "../../config/logger.js";
import { deliveryQueue } from "../queue/delivery.queue.js";
import { deliveryRepository } from "../../modules/deliveries/repositories/delivery.repository.js";

const POLL_INTERVAL_MS = 5000;
const BATCH_SIZE = 100;
const STALE_LOCK_TIMEOUT_MS = 60_000;

let running = false;
let dispatcherPromise: Promise<void> | null = null;

function sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Recover deliveries whose workers crashed or stopped processing.
 */
async function recoverStaleDeliveries(): Promise<void> {
    const staleBefore = new Date(
        Date.now() - STALE_LOCK_TIMEOUT_MS,
    );

    const result = await deliveryRepository.recoverStaleProcessing(
        staleBefore,
        BATCH_SIZE,
    );

    if (
    result.recovered > 0 ||
    result.failed > 0 ||
    result.succeeded > 0
) {
    logger.warn(
        {
            recovered: result.recovered,
            failed: result.failed,
            succeeded: result.succeeded,
        },
        "Stale delivery recovery completed",
    );
}
}

/**
 * Dispatch one retryable delivery safely.
 */
async function dispatchOneDelivery(
    deliveryId: string,
    nextAttempt: number,
): Promise<void> {
    const jobId = `delivery-${deliveryId}-attempt-${nextAttempt}`;

    const existingJob = await deliveryQueue.getJob(jobId);

    if (existingJob) {
        const state = await existingJob.getState();

        // These jobs are already scheduled or being processed.
        if (
            state === "active" ||
            state === "waiting" ||
            state === "delayed" ||
            state === "prioritized" ||
            state === "waiting-children"
        ) {
            return;
        }

        // A completed or failed job must not block a legitimate retry.
        if (state === "completed" || state === "failed") {
            await existingJob.remove();
        } else {
            logger.warn(
                { deliveryId, jobId, state },
                "Existing delivery job has an unexpected state; skipping dispatch",
            );
            return;
        }
    }

    await deliveryQueue.add(
        "webhook.deliver",
        { deliveryId },
        {
            jobId,
            attempts: 1,
        },
    );

    logger.info(
        { deliveryId, nextAttempt, jobId },
        "Retryable delivery dispatched",
    );
}

/**
 * Dispatch deliveries waiting for retry.
 */
async function dispatchRetryableDeliveries(): Promise<void> {
    const deliveries = await deliveryRepository.findRetryable(BATCH_SIZE);

    for (const delivery of deliveries) {
        const deliveryId = delivery._id.toString();
        const nextAttempt = delivery.attempts + 1;

        try {
            await dispatchOneDelivery(deliveryId, nextAttempt);
        } catch (error) {
            logger.error(
                {
                    err: error,
                    deliveryId,
                    nextAttempt,
                },
                "Failed to dispatch retryable delivery",
            );
        }
    }
}

/**
 * Main dispatcher loop.
 */
async function runDispatcher(): Promise<void> {
    while (running) {
        try {
            await recoverStaleDeliveries();
            await dispatchRetryableDeliveries();
        } catch (error) {
            logger.error(
                { err: error },
                "Delivery retry dispatcher iteration failed",
            );
        }

        if (running) {
            await sleep(POLL_INTERVAL_MS);
        }
    }
}

export async function startDeliveryRetryDispatcher(): Promise<void> {
    if (running) {
        return;
    }

    running = true;
    dispatcherPromise = runDispatcher();

    logger.info("Delivery retry dispatcher started");
}

export async function stopDeliveryRetryDispatcher(): Promise<void> {
    running = false;

    if (dispatcherPromise) {
        await dispatcherPromise;
        dispatcherPromise = null;
    }

    logger.info("Delivery retry dispatcher stopped");
}