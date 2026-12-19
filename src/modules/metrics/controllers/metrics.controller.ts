
import type {
    Request,
    Response,
    NextFunction,
} from "express";

import { AppError } from "../../../shared/errors/app-errors.js";
import { metricsService } from "../services/metrics.service.js";

export class MetricsController {
    async getDeliveryMetrics(
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> {
        try {
            const userId = req.user?.userId;

            if (!userId) {
                throw new AppError(
                    "Unauthorized access",
                    401,
                    "UNAUTHORIZED"
                );
            }

            const metrics =
                await metricsService.getDeliveryMetrics(userId);

            res.status(200).json({
                success: true,
                message: "Delivery metrics fetched successfully",
                data: metrics,
            });
        } catch (error) {
            next(error);
        }
    }
}

export const metricsController = new MetricsController();
