
import { Types } from "mongoose";
import { AppError } from "../../../shared/errors/app-errors.js";
import { webhookRepository } from "../repositories/webhook.repository.js";
import { webhookHealthRepository } from "../repositories/webhook-health.repository.js";

export class WebhookHealthService {
    async getWebhookHealth(webhookId: string, userId: string) {
        if (
            !Types.ObjectId.isValid(webhookId) ||
            !Types.ObjectId.isValid(userId)
        ) {
            throw new AppError(
                "Invalid webhook or user ID",
                400,
                "INVALID_ID",
            );
        }

        const webhook = await webhookRepository.findById(
            webhookId,
            userId,
        );

        if (!webhook) {
            throw new AppError(
                "Webhook not found",
                404,
                "WEBHOOK_NOT_FOUND",
            );
        }

        const health = await webhookHealthRepository.getWebhookHealth(
            webhookId,
            userId,
        );

        return {
            webhook: {
                id: webhook._id,
                name: webhook.name,
                url: webhook.url,
                status: webhook.status,
            },
            health,
        };
    }
}

export const webhookHealthService = new WebhookHealthService();
