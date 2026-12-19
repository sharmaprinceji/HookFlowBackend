
import { Types } from "mongoose";

import { AppError } from "../../../shared/errors/app-errors.js";
import { deliveryRepository } from "../../deliveries/repositories/delivery.repository.js";

export class MetricsService {
    async getDeliveryMetrics(userId: string) {
        if (!Types.ObjectId.isValid(userId)) {
            throw new AppError(
                "Invalid user ID",
                400,
                "INVALID_USER_ID"
            );
        }

        const metrics =
            await deliveryRepository.getDeliveryMetrics(userId);

        return {
            totalDeliveries: metrics.totalDeliveries,
            succeeded: metrics.succeeded,
            failed: metrics.failed,
            pending: metrics.pending,
            processing: metrics.processing,
            retrying: metrics.retrying,
            totalAttempts: metrics.totalAttempts,
            successRate: Number(metrics.successRate.toFixed(2)),
        };
    }
}

export const metricsService = new MetricsService();
