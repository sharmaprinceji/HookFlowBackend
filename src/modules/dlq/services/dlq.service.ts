
import { Types } from "mongoose";

import { deliveryRepository } from "../../deliveries/repositories/delivery.repository.js";
import { AppError } from "../../../shared/errors/app-errors.js";

const MAX_DLQ_REPLAYS = 5;

export class DlqService {
    async getDeadLetters(
        userId: string,
        page = 1,
        limit = 20
    ) {
        if (!Types.ObjectId.isValid(userId)) {
            throw new AppError(
                "Invalid user ID",
                400,
                "INVALID_USER_ID"
            );
        }

        if (
            !Number.isInteger(page) ||
            page < 1 ||
            !Number.isInteger(limit) ||
            limit < 1 ||
            limit > 100
        ) {
            throw new AppError(
                "Invalid pagination parameters",
                400,
                "INVALID_PAGINATION"
            );
        }

        return deliveryRepository.findDeadLetters(
            userId,
            page,
            limit
        );
    }

    async getDeadLetterById(
        deliveryId: string,
        userId: string
    ) {
        if (
            !Types.ObjectId.isValid(deliveryId) ||
            !Types.ObjectId.isValid(userId)
        ) {
            throw new AppError(
                "Invalid delivery or user ID",
                400,
                "INVALID_ID"
            );
        }

        const delivery =
            await deliveryRepository.findDeadLetterById(
                deliveryId,
                userId
            );

        if (!delivery) {
            throw new AppError(
                "Dead-letter delivery not found",
                404,
                "DLQ_DELIVERY_NOT_FOUND"
            );
        }

        return delivery;
    }

    // Manually replay a failed delivery
    async replayDeadLetter(
        deliveryId: string,
        userId: string
    ) {
        if (
            !Types.ObjectId.isValid(deliveryId) ||
            !Types.ObjectId.isValid(userId)
        ) {
            throw new AppError(
                "Invalid delivery or user ID",
                400,
                "INVALID_ID"
            );
        }

        // Verify that the delivery exists and belongs to this user.
        const delivery =
            await deliveryRepository.findDeadLetterById(
                deliveryId,
                userId
            );

        if (!delivery) {
            throw new AppError(
                "Dead-letter delivery not found",
                404,
                "DLQ_DELIVERY_NOT_FOUND"
            );
        }

        // Prevent unlimited manual replay.
        if (delivery.replayCount >= MAX_DLQ_REPLAYS) {
            throw new AppError(
                "Maximum replay limit reached for this delivery",
                409,
                "DLQ_REPLAY_LIMIT_REACHED"
            );
        }

        // Atomically transition FAILED -> RETRYING.
        // const replayedDelivery =
        //     await deliveryRepository.replayDeadLetter(
        //         deliveryId,
        //         userId,
        //         // delivery.replayCount,
        //         delivery.maxAttempts
        //     );

        const replayedDelivery =
            await deliveryRepository.replayDeadLetter(
                deliveryId,
                userId,
                MAX_DLQ_REPLAYS
            );

        if (!replayedDelivery) {
            throw new AppError(
                "Delivery replay could not be initiated. It may already have been replayed.",
                409,
                "DLQ_REPLAY_CONFLICT"
            );
        }

        return {
            delivery: replayedDelivery,
            replayCount: replayedDelivery.replayCount,
            message: "Delivery queued for replay",
        };
    }
}

export const dlqService = new DlqService();
