
import { Types } from "mongoose";

import { AppError } from "../../../shared/errors/app-errors.js";
import { deliveryRepository } from "../repositories/delivery.repository.js";

export class DeliveryLogsService {
    async getDeliveryTimeline(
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

        const result = await deliveryRepository.getDeliveryTimeline(
            deliveryId,
            userId
        );

        if (!result) {
            throw new AppError(
                "Delivery not found",
                404,
                "DELIVERY_NOT_FOUND"
            );
        }

        return result;
    }
}

export const deliveryLogsService = new DeliveryLogsService();

