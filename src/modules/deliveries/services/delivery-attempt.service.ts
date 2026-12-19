
import { Types } from "mongoose";

import { deliveryRepository } from "../repositories/delivery.repository.js";
import { deliveryAttemptRepository } from "../repositories/delivery-attempt.repository.js";

import { AppError } from "../../../shared/errors/app-errors.js";

export class DeliveryAttemptService {
    async getDeliveryAttempts(
        deliveryId: string,
        userId: string,
    ) {
        if (
            !Types.ObjectId.isValid(deliveryId) ||
            !Types.ObjectId.isValid(userId)
        ) {
            throw new AppError(
                "Invalid delivery or user ID",
                400,
                "INVALID_ID",
            );
        }

        const delivery = await deliveryRepository.findById(
            deliveryId,
            userId,
        );

        if (!delivery) {
            throw new AppError(
                "Delivery not found",
                404,
                "DELIVERY_NOT_FOUND",
            );
        }

        const attempts =
            await deliveryAttemptRepository.findByDeliveryId(
                deliveryId,
                userId,
            );

        return {
            deliveryId,
            totalAttempts: attempts.length,
            attempts,
        };
    }
}

export const deliveryAttemptService =
    new DeliveryAttemptService();
