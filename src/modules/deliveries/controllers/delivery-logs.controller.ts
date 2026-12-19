
import type {
    Request,
    Response,
    NextFunction,
} from "express";

import { AppError } from "../../../shared/errors/app-errors.js";
import { deliveryLogsService } from "../services/delivery-logs.service.js";

export class DeliveryLogsController {
    async getDeliveryTimeline(
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> {
        try {
            const deliveryId = Array.isArray(req.params.id)
                ? req.params.id[0]
                : req.params.id;

            const userId = req.user?.userId;

            if (!deliveryId) {
                throw new AppError(
                    "Delivery ID is required",
                    400,
                    "DELIVERY_ID_REQUIRED"
                );
            }

            if (!userId) {
                throw new AppError(
                    "Unauthorized access",
                    401,
                    "UNAUTHORIZED"
                );
            }

            const result =
                await deliveryLogsService.getDeliveryTimeline(
                    deliveryId,
                    userId
                );

            res.status(200).json({
                success: true,
                message: "Delivery timeline fetched successfully",
                data: result,
            });
        } catch (error) {
            next(error);
        }
    }
}

export const deliveryLogsController =
    new DeliveryLogsController();
