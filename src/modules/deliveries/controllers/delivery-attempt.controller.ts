
import type { Request, Response, NextFunction } from "express";

import { deliveryAttemptService } from "../services/delivery-attempt.service.js";

export class DeliveryAttemptController {
    async getDeliveryAttempts(
        req: Request,
        res: Response,
        next: NextFunction,
    ): Promise<void> {
        try {
            const deliveryId = req.params.id;

            if (typeof deliveryId !== "string") {
                res.status(400).json({
                    success: false,
                    message: "Invalid delivery ID",
                });
                return;
            }

            const userId = req.user?.userId;

            if (!userId) {
                res.status(401).json({
                    success: false,
                    message: "Authentication required",
                });
                return;
            }

            const result =
                await deliveryAttemptService.getDeliveryAttempts(
                    deliveryId,
                    userId,
                );

            res.status(200).json({
                success: true,
                message: "Delivery attempt history fetched successfully",
                data: result,
            });
        } catch (error) {
            next(error);
        }
    }
}

export const deliveryAttemptController =
    new DeliveryAttemptController();
