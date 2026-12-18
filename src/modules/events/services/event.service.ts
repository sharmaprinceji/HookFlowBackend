
import { createHash } from "node:crypto";
import mongoose, { Types } from "mongoose";

import { AppError } from "../../../shared/errors/app-errors.js";

import {
  EventStatus,
  type EventDocument,
} from "../models/event.model.js";

import { eventRepository } from "../repositories/event.repository.js";
import { outboxRepository } from "../repositories/outbox.repository.js";

import type { CreateEventDTO } from "../dto/create-event.dto.js";

interface EventResponse {
  id: string;
  event: string;
  payload: Record<string, unknown>;
  status: EventStatus;
  createdAt: Date;
}

export interface IngestEventResult {
  event: EventResponse;
  duplicate: boolean;
}

/**
 * Recursively sort object keys to generate
 * a deterministic payload representation.
 */
const canonicalize = (value: unknown): unknown => {
  if (Array.isArray(value)) {
    return value.map(canonicalize);
  }

  if (value !== null && typeof value === "object") {
    const sortedObject: Record<string, unknown> = {};

    for (const key of Object.keys(value).sort()) {
      sortedObject[key] = canonicalize(
        (value as Record<string, unknown>)[key]
      );
    }

    return sortedObject;
  }

  return value;
};

const hashPayload = (
  payload: Record<string, unknown>
): string => {
  const canonicalPayload = JSON.stringify(
    canonicalize(payload)
  );

  return createHash("sha256")
    .update(canonicalPayload)
    .digest("hex");
};

export class EventService {
  private validateUserId(userId: string): void {
    if (!Types.ObjectId.isValid(userId)) {
      throw new AppError(
        "Invalid user ID",
        400,
        "INVALID_USER_ID"
      );
    }
  }

  private toEventResponse(
    event: EventDocument
  ): EventResponse {
    return {
      id: event._id.toString(),
      event: event.eventName,
      payload: event.payload,
      status: event.status,
      createdAt: event.createdAt,
    };
  }

  async ingestEvent(
    userId: string,
    data: CreateEventDTO
  ): Promise<IngestEventResult> {
    this.validateUserId(userId);

    const payloadHash = hashPayload(data.payload);

    const session = await mongoose.startSession();

    try {
      let result: IngestEventResult | undefined;

      await session.withTransaction(async () => {
        const existingEvent =
          await eventRepository.findByIdempotencyKey(
            userId,
            data.idempotencyKey,
            session
          );

        if (existingEvent) {
          if (existingEvent.payloadHash !== payloadHash) {
            throw new AppError(
              "Idempotency key already used with a different payload",
              409,
              "IDEMPOTENCY_KEY_REUSED"
            );
          }

          result = {
            event: this.toEventResponse(existingEvent),
            duplicate: true,
          };

          return;
        }

        const event = await eventRepository.create(
          {
            userId: new Types.ObjectId(userId),
            eventName: data.event,
            payload: data.payload,
            payloadHash,
            idempotencyKey: data.idempotencyKey,
            status: EventStatus.RECEIVED,
          },
          session
        );

        await outboxRepository.create(
          {
            eventId: event._id,
          },
          session
        );

        result = {
          event: this.toEventResponse(event),
          duplicate: false,
        };
      });

      if (!result) {
        throw new AppError(
          "Event ingestion transaction failed",
          500,
          "EVENT_INGESTION_FAILED"
        );
      }

      return result;
    } catch (error) {
      // Handle concurrent requests with the same idempotency key.
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === 11000
      ) {
        const existingEvent =
          await eventRepository.findByIdempotencyKey(
            userId,
            data.idempotencyKey
          );

        if (existingEvent) {
          if (existingEvent.payloadHash !== payloadHash) {
            throw new AppError(
              "Idempotency key already used with a different payload",
              409,
              "IDEMPOTENCY_KEY_REUSED"
            );
          }

          return {
            event: this.toEventResponse(existingEvent),
            duplicate: true,
          };
        }
      }

      throw error;
    } finally {
      await session.endSession();
    }
  }
}

export const eventService = new EventService();