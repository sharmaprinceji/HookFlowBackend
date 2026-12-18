
import { logger } from "../../config/logger.js";
import { outboxPublisherService } from "../../modules/events/services/outbox-publisher.service.js";

const POLL_INTERVAL_MS = 1000;
const ERROR_RETRY_INTERVAL_MS = 3000;

export class OutboxPublisherWorker {
  private isRunning = false;
  private workerPromise: Promise<void> | null = null;

  start(): void {
    if (this.isRunning) {
      logger.warn("Outbox publisher worker is already running");
      return;
    }

    this.isRunning = true;
    this.workerPromise = this.run();

    logger.info("Outbox publisher worker started");
  }

  async stop(): Promise<void> {
    if (!this.isRunning) return;

    this.isRunning = false;

    if (this.workerPromise) {
      await this.workerPromise;
      this.workerPromise = null;
    }

    logger.info("Outbox publisher worker stopped");
  }

  private async run(): Promise<void> {
    while (this.isRunning) {
      try {
        const processed = await outboxPublisherService.publishNext();

        // Immediately check for more records when work was found.
        if (!processed) {
          await this.delay(POLL_INTERVAL_MS);
        }
      } catch (error) {
        logger.error(
          { err: error },
          "Outbox publisher worker encountered an error"
        );

        await this.delay(ERROR_RETRY_INTERVAL_MS);
      }
    }
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => {
      setTimeout(resolve, ms);
    });
  }
}

export const outboxPublisherWorker = new OutboxPublisherWorker();
