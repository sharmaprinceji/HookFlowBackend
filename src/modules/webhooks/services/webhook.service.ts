
import { Types } from "mongoose";

import { AppError } from "../../../shared/errors/app-errors.js";

import {
    WebhookStatus,
    type IWebhook,
    type WebhookDocument,
} from "../models/webhook.model.js";

import { webhookRepository } from "../repositories/webhook.repository.js";

import {
    encryptSecret,
    decryptSecret,
    generateWebhookSecret,
} from "../../../shared/utils/encryption.util.js";

import {
    validateWebhookUrl,
} from "../../../shared/utils/webhook-url-security.util.js";

interface CreateWebhookInput {
    name: string;
    url: string;
    description?: string;
    events: string[];
}

interface UpdateWebhookInput {
    name?: string;
    url?: string;
    description?: string;
    events?: string[];
}

interface WebhookResponse {
    id: string;
    name: string;
    url: string;
    description?: string;
    events: string[];
    status: WebhookStatus;
    createdAt: Date;
    updatedAt: Date;
}

const toWebhookResponse = (
    webhook: WebhookDocument
): WebhookResponse => ({
    id: webhook._id.toString(),
    name: webhook.name,
    url: webhook.url,
    description: webhook.description,
    events: webhook.events,
    status: webhook.status,
    createdAt: webhook.createdAt,
    updatedAt: webhook.updatedAt,
});

export class WebhookService {
    private validateUserId(userId: string): void {
        if (!Types.ObjectId.isValid(userId)) {
            throw new AppError(
                "Invalid user ID",
                400,
                "INVALID_USER_ID"
            );
        }
    }

    private validateEvents(events: string[]): void {
        if (!Array.isArray(events) || events.length === 0) {
            throw new AppError(
                "At least one event subscription is required",
                400,
                "INVALID_EVENTS"
            );
        }

        if (
            events.length > 50 ||
            events.some(
                (event) =>
                    typeof event !== "string" ||
                    !/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/.test(event)
            )
        ) {
            throw new AppError(
                "Invalid event subscription",
                400,
                "INVALID_EVENTS"
            );
        }

        if (new Set(events).size !== events.length) {
            throw new AppError(
                "Duplicate event subscriptions are not allowed",
                400,
                "DUPLICATE_EVENTS"
            );
        }
    }

    async createWebhook(
        userId: string,
        data: CreateWebhookInput
    ) {
        this.validateUserId(userId);

        // Validate URL and DNS before saving.
        const validatedUrl = await validateWebhookUrl(data.url);

        this.validateEvents(data.events);

        const secret = generateWebhookSecret();
        const secretEncrypted = encryptSecret(secret);

        const webhook = await webhookRepository.create({
            userId: new Types.ObjectId(userId),
            name: data.name,
            url: validatedUrl.toString(),
            description: data.description,
            events: data.events,
            status: WebhookStatus.ACTIVE,
            secretEncrypted,
        });

        return {
            webhook: toWebhookResponse(webhook),
            secret,
        };
    }

    async getWebhooks(
        userId: string,
        page = 1,
        limit = 10
    ) {
        this.validateUserId(userId);

        if (
            !Number.isInteger(page) ||
            !Number.isInteger(limit) ||
            page < 1 ||
            limit < 1 ||
            limit > 100
        ) {
            throw new AppError(
                "Invalid pagination parameters",
                400,
                "INVALID_PAGINATION"
            );
        }

        const result = await webhookRepository.findAllByUser(
            userId,
            page,
            limit
        );

        return {
            data: result.data.map(toWebhookResponse),
            pagination: result.pagination,
        };
    }

    async getWebhookById(
        userId: string,
        webhookId: string
    ) {
        this.validateUserId(userId);

        const webhook = await webhookRepository.findById(
            webhookId,
            userId
        );

        if (!webhook) {
            throw new AppError(
                "Webhook not found",
                404,
                "WEBHOOK_NOT_FOUND"
            );
        }

        return toWebhookResponse(webhook);
    }

    async updateWebhook(
        userId: string,
        webhookId: string,
        data: UpdateWebhookInput
    ) {
        this.validateUserId(userId);

        const updateData: Partial<IWebhook> = {
            ...data,
        };

        if (data.url !== undefined) {
            const validatedUrl = await validateWebhookUrl(data.url);
            updateData.url = validatedUrl.toString();
        }

        if (data.events !== undefined) {
            this.validateEvents(data.events);
        }

        const webhook = await webhookRepository.update(
            webhookId,
            userId,
            updateData
        );

        if (!webhook) {
            throw new AppError(
                "Webhook not found",
                404,
                "WEBHOOK_NOT_FOUND"
            );
        }

        return toWebhookResponse(webhook);
    }

    async updateWebhookStatus(
        userId: string,
        webhookId: string,
        status: WebhookStatus
    ) {
        this.validateUserId(userId);

        if (!Object.values(WebhookStatus).includes(status)) {
            throw new AppError(
                "Invalid webhook status",
                400,
                "INVALID_WEBHOOK_STATUS"
            );
        }

        const webhook = await webhookRepository.update(
            webhookId,
            userId,
            { status }
        );

        if (!webhook) {
            throw new AppError(
                "Webhook not found",
                404,
                "WEBHOOK_NOT_FOUND"
            );
        }

        return toWebhookResponse(webhook);
    }

    async deleteWebhook(
        userId: string,
        webhookId: string
    ) {
        this.validateUserId(userId);

        const deleted = await webhookRepository.delete(
            webhookId,
            userId
        );

        if (!deleted) {
            throw new AppError(
                "Webhook not found",
                404,
                "WEBHOOK_NOT_FOUND"
            );
        }

        return {
            message: "Webhook deleted successfully",
        };
    }

    async rotateWebhookSecret(
        userId: string,
        webhookId: string
    ) {
        this.validateUserId(userId);

        const existing = await webhookRepository.findById(
            webhookId,
            userId
        );

        if (!existing) {
            throw new AppError(
                "Webhook not found",
                404,
                "WEBHOOK_NOT_FOUND"
            );
        }

        const secret = generateWebhookSecret();

        const updated = await webhookRepository.update(
            webhookId,
            userId,
            {
                secretEncrypted: encryptSecret(secret),
            }
        );

        if (!updated) {
            throw new AppError(
                "Unable to rotate webhook secret",
                500,
                "SECRET_ROTATION_FAILED"
            );
        }

        return {
            message: "Webhook secret rotated successfully",
            secret,
        };
    }

    async getWebhookSigningSecret(
        userId: string,
        webhookId: string
    ): Promise<string> {
        this.validateUserId(userId);

        const webhook = await webhookRepository.findByIdWithSecret(
            webhookId,
            userId
        );

        if (!webhook) {
            throw new AppError(
                "Webhook not found",
                404,
                "WEBHOOK_NOT_FOUND"
            );
        }

        return decryptSecret(webhook.secretEncrypted);
    }
}

export const webhookService = new WebhookService();
