
import { Types, type ClientSession } from "mongoose";

import {
    EventModel,
    EventStatus,
    type EventDocument,
    type IEvent,
} from "../models/event.model.js";

interface EventPagination {
    page: number;
    limit: number;
}

export class EventRepository {
    async create(
        data: Partial<IEvent>,
        session?: ClientSession
    ): Promise<EventDocument> {
        const event = new EventModel(data);
        return event.save({ session });
    }

    async findById(
        eventId: string,
        userId: string
    ): Promise<EventDocument | null> {
        if (
            !Types.ObjectId.isValid(eventId) ||
            !Types.ObjectId.isValid(userId)
        ) {
            return null;
        }

        return EventModel.findOne({
            _id: new Types.ObjectId(eventId),
            userId: new Types.ObjectId(userId),
        }).exec();
    }

    async findByIdempotencyKey(
        userId: string,
        idempotencyKey: string,
        session?: ClientSession
    ): Promise<EventDocument | null> {
        if (!Types.ObjectId.isValid(userId)) {
            return null;
        }

        return EventModel.findOne({
            userId: new Types.ObjectId(userId),
            idempotencyKey,
        })
            .select("+payloadHash")
            .session(session ?? null)
            .exec();
    }

    async findAllByUser(
        userId: string,
        pagination: EventPagination
    ) {
        if (!Types.ObjectId.isValid(userId)) {
            return {
                data: [],
                pagination: {
                    page: pagination.page,
                    limit: pagination.limit,
                    total: 0,
                    totalPages: 0,
                },
            };
        }

        const { page, limit } = pagination;

        const filter = {
            userId: new Types.ObjectId(userId),
        };

        const skip = (page - 1) * limit;

        const [data, total] = await Promise.all([
            EventModel.find(filter)
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .exec(),

            EventModel.countDocuments(filter).exec(),
        ]);

        return {
            data,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit),
            },
        };
    }

    async findByEventName(
        userId: string,
        eventName: string
    ): Promise<EventDocument[]> {
        if (!Types.ObjectId.isValid(userId)) {
            return [];
        }

        return EventModel.find({
            userId: new Types.ObjectId(userId),
            eventName,
        })
            .sort({ createdAt: -1 })
            .exec();
    }

    async updateStatus(
        eventId: string,
        userId: string,
        status: EventStatus
    ): Promise<EventDocument | null> {
        if (
            !Types.ObjectId.isValid(eventId) ||
            !Types.ObjectId.isValid(userId)
        ) {
            return null;
        }

        return EventModel.findOneAndUpdate(
            {
                _id: new Types.ObjectId(eventId),
                userId: new Types.ObjectId(userId),
            },
            {
                $set: { status },
            },
            {
                returnDocument: "after",
                runValidators: true,
            }
        ).exec();
    }

    async findByIdForProcessing(
  eventId: string
): Promise<EventDocument | null> {
  if (!Types.ObjectId.isValid(eventId)) {
    return null;
  }

  return EventModel.findById(
    new Types.ObjectId(eventId)
  ).exec();
}
}

export const eventRepository = new EventRepository();
