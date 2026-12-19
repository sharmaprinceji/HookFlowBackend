
import { logger } from "../../config/logger.js";
import { outboxPublisherService } from "../../modules/events/services/outbox-publisher.service.js";
import { workerHealthRegistry } from "./worker-health.registry.js";

const POLL_INTERVAL_MS = 1000;
const ERROR_RETRY_INTERVAL_MS = 3000;

export class OutboxPublisherWorker {
    private isRunning = false;
    private workerPromise: Promise<void> | null = null;
    private delayTimer: ReturnType<typeof setTimeout> | null = null;
    private resolveDelay: (() => void) | null = null;

    start(): void {
        if (this.isRunning) {
            logger.warn("Outbox publisher worker is already running");
            return;
        }

        workerHealthRegistry.markStarting("outboxPublisher");

        this.isRunning = true;

        try {
            this.workerPromise = this.run();

            workerHealthRegistry.markRunning("outboxPublisher");

            logger.info("Outbox publisher worker started");
        } catch (error) {
            this.isRunning = false;

            workerHealthRegistry.markError(
                "outboxPublisher",
                error,
            );

            logger.error(
                { err: error },
                "Failed to start outbox publisher worker",
            );

            throw error;
        }
    }

    async stop(): Promise<void> {
        if (!this.isRunning) {
            return;
        }

        this.isRunning = false;

        // Interrupt any pending polling delay.
        this.clearDelay();

        if (this.workerPromise) {
            await this.workerPromise;
            this.workerPromise = null;
        }

        workerHealthRegistry.markStopped("outboxPublisher");

        logger.info("Outbox publisher worker stopped");
    }

    private async run(): Promise<void> {
        while (this.isRunning) {
            try {
                const processed =
                    await outboxPublisherService.publishNext();

                if (!processed && this.isRunning) {
                    await this.delay(POLL_INTERVAL_MS);
                }
            } catch (error) {
                logger.error(
                    { err: error },
                    "Outbox publisher worker encountered an error",
                );

                if (this.isRunning) {
                    await this.delay(ERROR_RETRY_INTERVAL_MS);
                }
            }
        }
    }

    private delay(ms: number): Promise<void> {
        return new Promise((resolve) => {
            this.resolveDelay = resolve;

            this.delayTimer = setTimeout(() => {
                this.delayTimer = null;
                this.resolveDelay = null;
                resolve();
            }, ms);
        });
    }

    private clearDelay(): void {
        if (this.delayTimer) {
            clearTimeout(this.delayTimer);
            this.delayTimer = null;
        }

        if (this.resolveDelay) {
            this.resolveDelay();
            this.resolveDelay = null;
        }
    }
}

export const outboxPublisherWorker = new OutboxPublisherWorker();
