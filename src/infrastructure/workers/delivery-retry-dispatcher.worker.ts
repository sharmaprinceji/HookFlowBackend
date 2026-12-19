
import { logger } from "../../config/logger.js";

import { deliveryQueue } from "../queue/delivery.queue.js";

import {
    deliveryRepository,
} from "../../modules/deliveries/repositories/delivery.repository.js";

import {
    workerHealthRegistry,
} from "./worker-health.registry.js";

const POLL_INTERVAL_MS = 5000;
const BATCH_SIZE = 100;
const STALE_LOCK_TIMEOUT_MS = 60_000;

let running = false;
let dispatcherPromise: Promise<void> | null = null;

let delayTimer: ReturnType<typeof setTimeout> | null = null;
let resolveDelay: (() => void) | null = null;

/**
 * Interruptible sleep.
 * Allows graceful shutdown without waiting for the polling interval.
 */
function sleep(ms: number): Promise<void> {
    return new Promise((resolve) => {
        resolveDelay = resolve;

        delayTimer = setTimeout(() => {
            delayTimer = null;
            resolveDelay = null;
            resolve();
        }, ms);
    });
}

/**
 * Interrupt pending sleep during shutdown.
 */
function clearSleep(): void {
    if (delayTimer) {
        clearTimeout(delayTimer);
        delayTimer = null;
    }

    if (resolveDelay) {
        const resolve = resolveDelay;
        resolveDelay = null;
        resolve();
    }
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

        // Already scheduled or being processed.
        if (
            state === "active" ||
            state === "waiting" ||
            state === "delayed" ||
            state === "prioritized" ||
            state === "waiting-children"
        ) {
            return;
        }

        // Completed or failed jobs must not block a legitimate retry.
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
    const deliveries = await deliveryRepository.findRetryable(
        BATCH_SIZE,
    );

    for (const delivery of deliveries) {
        if (!running) {
            break;
        }

        const deliveryId = delivery._id.toString();
        const nextAttempt = delivery.attempts + 1;

        try {
            await dispatchOneDelivery(
                deliveryId,
                nextAttempt,
            );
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

            if (!running) {
                break;
            }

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

/**
 * Start delivery retry dispatcher.
 */
export async function startDeliveryRetryDispatcher(): Promise<void> {
    if (dispatcherPromise) {
        logger.warn(
            "Delivery retry dispatcher is already running or shutting down",
        );

        return;
    }

    workerHealthRegistry.markStarting(
        "deliveryRetryDispatcher",
    );

    try {
        running = true;

        dispatcherPromise = runDispatcher();

        workerHealthRegistry.markRunning(
            "deliveryRetryDispatcher",
        );

        logger.info("Delivery retry dispatcher started");
    } catch (error) {
        running = false;

        workerHealthRegistry.markError(
            "deliveryRetryDispatcher",
            error,
        );

        logger.error(
            { err: error },
            "Failed to start delivery retry dispatcher",
        );

        throw error;
    }
}

/**
 * Stop delivery retry dispatcher gracefully.
 */
export async function stopDeliveryRetryDispatcher(): Promise<void> {
    if (!dispatcherPromise) {
        return;
    }

    running = false;

    // Interrupt pending polling delay.
    clearSleep();

    const currentDispatcher = dispatcherPromise;

    try {
        await currentDispatcher;

        workerHealthRegistry.markStopped(
            "deliveryRetryDispatcher",
        );

        logger.info("Delivery retry dispatcher stopped");
    } catch (error) {
        workerHealthRegistry.markError(
            "deliveryRetryDispatcher",
            error,
        );

        logger.error(
            { err: error },
            "Failed to stop delivery retry dispatcher cleanly",
        );

        throw error;
    } finally {
        if (dispatcherPromise === currentDispatcher) {
            dispatcherPromise = null;
        }
    }
}
