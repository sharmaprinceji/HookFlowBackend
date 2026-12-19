
import type { Request, Response, NextFunction } from "express";
import { AppError } from "../../../shared/errors/app-errors.js";
import { webhookHealthService } from "../services/webhook-health.service.js";

export class WebhookHealthController {
    async getWebhookHealth(
        req: Request,
        res: Response,
        next: NextFunction,
    ): Promise<void> {
        try {
            const webhookId = Array.isArray(req.params.id)
                ? req.params.id[0]
                : req.params.id;

            const userId = req.user?.userId;

            if (!webhookId) {
                throw new AppError(
                    "Webhook ID is required",
                    400,
                    "WEBHOOK_ID_REQUIRED",
                );
            }

            if (!userId) {
                throw new AppError(
                    "Unauthorized access",
                    401,
                    "UNAUTHORIZED",
                );
            }

            const result = await webhookHealthService.getWebhookHealth(
                webhookId,
                userId,
            );

            res.status(200).json({
                success: true,
                message: "Webhook health fetched successfully",
                data: result,
            });
        } catch (error) {
            next(error);
        }
    }
}

export const webhookHealthController = new WebhookHealthController();
