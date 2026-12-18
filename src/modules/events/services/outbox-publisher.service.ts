import { logger } from "../../../config/logger.js";
import {
  eventQueue,
  type EventQueuePayload,
} from "../../../infrastructure/queue/event.queue.js";
import {
  OutboxStatus,
} from "../models/outbox.model.js";
import { outboxRepository } from "../repositories/outbox.repository.js";

const MAX_ATTEMPTS = 10;
const LOCK_TIMEOUT_MS = 60_000;
const BASE_RETRY_DELAY_MS = 1_000;
const MAX_RETRY_DELAY_MS = 5 * 60 * 1_000;

export class OutboxPublisherService {
  async publishNext(): Promise<boolean> {
    const staleBefore = new Date(Date.now() - LOCK_TIMEOUT_MS);

    const outbox = await outboxRepository.claimNext(staleBefore);

    if (!outbox) {
      return false;
    }

    const outboxId = outbox._id.toString();
    const eventId = outbox.eventId.toString();
    const lockToken = outbox.lockToken;
    const attempts = outbox.attempts;

    if (!lockToken) {
      logger.error({ outboxId }, "Outbox record has no lock token");
      return true;
    }

    if (outbox.status !== OutboxStatus.PROCESSING) {
      logger.warn({ outboxId }, "Claimed Outbox record is not PROCESSING");
      return true;
    }

    if (attempts > MAX_ATTEMPTS) {
      await outboxRepository.markFailed(
        outboxId,
        lockToken,
        "Maximum publishing attempts exceeded"
      );

      logger.error(
        { outboxId, eventId, attempts },
        "Outbox publishing permanently failed"
      );

      return true;
    }

    try {
      const payload: EventQueuePayload = { eventId };

      await eventQueue.add("event.received", payload, {
        jobId: `event-${eventId}`,
      });
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);

      if (attempts >= MAX_ATTEMPTS) {
        const markedFailed = await outboxRepository.markFailed(
          outboxId,
          lockToken,
          errorMessage
        );

        if (!markedFailed) {
          logger.warn(
            { outboxId, eventId },
            "Could not mark failed: Outbox lock was lost"
          );
        }

        return true;
      }

      const retryDelay = Math.min(
        BASE_RETRY_DELAY_MS * 2 ** (attempts - 1),
        MAX_RETRY_DELAY_MS
      );

      const nextAttemptAt = new Date(Date.now() + retryDelay);

      const scheduled = await outboxRepository.scheduleRetry(
        outboxId,
        lockToken,
        nextAttemptAt,
        errorMessage
      );

      if (scheduled) {
        logger.warn(
          { outboxId, eventId, attempts, retryDelay },
          "Event publishing failed; retry scheduled"
        );
      } else {
        logger.warn(
          { outboxId, eventId },
          "Could not schedule retry: Outbox lock was lost"
        );
      }

      return true;
    }

    const published = await outboxRepository.markPublished(
      outboxId,
      lockToken
    );

    if (!published) {
      logger.warn(
        { outboxId, eventId },
        "Queue job added, but Outbox lock was lost before marking published"
      );

      return true;
    }

    logger.info(
      { outboxId, eventId, attempts },
      "Event successfully published to BullMQ"
    );

    return true;
  }
}

export const outboxPublisherService = new OutboxPublisherService();