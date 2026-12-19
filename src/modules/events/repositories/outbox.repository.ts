
import { randomUUID } from "node:crypto";
import { Types, type ClientSession } from "mongoose";

import {
  OutboxModel,
  OutboxStatus,
  type OutboxDocument,
} from "../models/outbox.model.js";

interface CreateOutboxInput {
  eventId: Types.ObjectId;
}

export class OutboxRepository {
 async create(
  data: CreateOutboxInput,
  session?: ClientSession
): Promise<OutboxDocument> {
  const outbox = new OutboxModel({
    eventId: data.eventId,
    status: OutboxStatus.PENDING,
    attempts: 0,
    availableAt: new Date(),
  });

  return outbox.save({ session });
}

  /**
   * Atomically claims one available record.
   * Also recovers records whose processing lock expired.
   */
  async claimNext(
    staleBefore: Date
  ): Promise<OutboxDocument | null> {
    const now = new Date();
    const lockToken = randomUUID();

    return OutboxModel.findOneAndUpdate(
      {
        $or: [
          {
            status: OutboxStatus.PENDING,
            availableAt: { $lte: now },
          },
          {
            status: OutboxStatus.PROCESSING,
            lockedAt: { $lte: staleBefore },
          },
        ],
      },
      {
        $set: {
          status: OutboxStatus.PROCESSING,
          lockedAt: now,
          lockToken,
        },
        $inc: {
          attempts: 1,
        },
      },
      {
         returnDocument: "after",
        sort: {
          createdAt: 1,
        },
      }
    )
      .select("+lockToken")
      .exec();
  }

  async markPublished(
    id: string,
    lockToken: string
  ): Promise<boolean> {
    if (!Types.ObjectId.isValid(id)) {
      return false;
    }

    const result = await OutboxModel.updateOne(
      {
        _id: new Types.ObjectId(id),
        status: OutboxStatus.PROCESSING,
        lockToken,
      },
      {
        $set: {
          status: OutboxStatus.PUBLISHED,
          publishedAt: new Date(),
          lockedAt: null,
          lockToken: null,
          lastError: null,
        },
      }
    ).exec();

    return result.modifiedCount === 1;
  }

  async scheduleRetry(
    id: string,
    lockToken: string,
    nextAttemptAt: Date,
    error: string
  ): Promise<boolean> {
    if (!Types.ObjectId.isValid(id)) {
      return false;
    }

    const result = await OutboxModel.updateOne(
      {
        _id: new Types.ObjectId(id),
        status: OutboxStatus.PROCESSING,
        lockToken,
      },
      {
        $set: {
          status: OutboxStatus.PENDING,
          availableAt: nextAttemptAt,
          lockedAt: null,
          lockToken: null,
          lastError: error.slice(0, 2000),
        },
      }
    ).exec();

    return result.modifiedCount === 1;
  }

  async markFailed(
    id: string,
    lockToken: string,
    error: string
  ): Promise<boolean> {
    if (!Types.ObjectId.isValid(id)) {
      return false;
    }

    const result = await OutboxModel.updateOne(
      {
        _id: new Types.ObjectId(id),
        status: OutboxStatus.PROCESSING,
        lockToken,
      },
      {
        $set: {
          status: OutboxStatus.FAILED,
          lockedAt: null,
          lockToken: null,
          lastError: error.slice(0, 2000),
        },
      }
    ).exec();

    return result.modifiedCount === 1;
  }
}

export const outboxRepository = new OutboxRepository();
