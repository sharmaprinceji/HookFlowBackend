
import { Types } from "mongoose";

import {
    DeliveryAttemptModel,
    type DeliveryAttemptDocument,
} from "../models/delivery-attempt.model.js";

interface CreateDeliveryAttemptInput {
    deliveryId: string;
    userId: string;
    attemptNumber: number;
    requestUrl: string;
    responseStatusCode?: number;
    responseBody?: string;
    durationMs: number;
    error?: string;
    attemptedAt?: Date;
}

export class DeliveryAttemptRepository {
    async create(
        data: CreateDeliveryAttemptInput,
    ): Promise<DeliveryAttemptDocument> {
        if (
            !Types.ObjectId.isValid(data.deliveryId) ||
            !Types.ObjectId.isValid(data.userId)
        ) {
            throw new Error("Invalid delivery attempt identifiers");
        }

        if (
            !Number.isInteger(data.attemptNumber) ||
            data.attemptNumber < 1
        ) {
            throw new Error("Invalid attempt number");
        }

        if (
            !Number.isFinite(data.durationMs) ||
            data.durationMs < 0
        ) {
            throw new Error("Invalid delivery duration");
        }

        if (
            data.responseStatusCode !== undefined &&
            (
                !Number.isInteger(data.responseStatusCode) ||
                data.responseStatusCode < 100 ||
                data.responseStatusCode > 599
            )
        ) {
            throw new Error("Invalid response status code");
        }

        if (
            data.attemptedAt &&
            Number.isNaN(data.attemptedAt.getTime())
        ) {
            throw new Error("Invalid attempt timestamp");
        }

        const attempt = await DeliveryAttemptModel.create({
            deliveryId: new Types.ObjectId(data.deliveryId),
            userId: new Types.ObjectId(data.userId),
            attemptNumber: data.attemptNumber,
            requestUrl: data.requestUrl,
            responseStatusCode: data.responseStatusCode,
            responseBody: data.responseBody?.slice(0, 5000),
            durationMs: data.durationMs,
            error: data.error?.slice(0, 1000),
            attemptedAt: data.attemptedAt ?? new Date(),
        });

        return attempt;
    }

    async findByDeliveryId(
        deliveryId: string,
        userId: string,
    ): Promise<DeliveryAttemptDocument[]> {
        if (
            !Types.ObjectId.isValid(deliveryId) ||
            !Types.ObjectId.isValid(userId)
        ) {
            return [];
        }

        return DeliveryAttemptModel.find({
            deliveryId: new Types.ObjectId(deliveryId),
            userId: new Types.ObjectId(userId),
        })
            .sort({ attemptNumber: 1 })
            .exec();
    }

    async countByDeliveryId(
        deliveryId: string,
        userId: string,
    ): Promise<number> {
        if (
            !Types.ObjectId.isValid(deliveryId) ||
            !Types.ObjectId.isValid(userId)
        ) {
            return 0;
        }

        return DeliveryAttemptModel.countDocuments({
            deliveryId: new Types.ObjectId(deliveryId),
            userId: new Types.ObjectId(userId),
        }).exec();
    }
}

export const deliveryAttemptRepository =
    new DeliveryAttemptRepository();
