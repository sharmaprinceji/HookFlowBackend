
import type { RequestHandler } from "express";

import { AppError } from "../../../shared/errors/app-errors.js";

import {
  WebhookStatus,
} from "../models/webhook.model.js";

import {
  webhookService,
} from "../services/webhook.service.js";

import type {
  CreateWebhookDTO,
} from "../dto/create-webhook.dto.js";

import type {
  UpdateWebhookDTO,
} from "../dto/update-webhook.dto.js";

const getUserId = (req: Parameters<RequestHandler>[0]): string => {
  if (!req.user?.userId) {
    throw new AppError(
      "Authentication required",
      401,
      "UNAUTHORIZED"
    );
  }

  return req.user.userId;
};

const getWebhookId = (
  req: Parameters<RequestHandler>[0]
): string => {
  const id = req.params.id;

  if (typeof id !== "string" || !id.trim()) {
    throw new AppError(
      "Invalid webhook ID",
      400,
      "INVALID_WEBHOOK_ID"
    );
  }

  return id;
};

const parsePositiveInteger = (
  value: unknown,
  defaultValue: number
): number => {
  if (value === undefined) {
    return defaultValue;
  }

  if (
    typeof value !== "string" ||
    !/^\d+$/.test(value)
  ) {
    throw new AppError(
      "Invalid pagination parameters",
      400,
      "INVALID_PAGINATION"
    );
  }

  const parsed = Number(value);

  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    throw new AppError(
      "Invalid pagination parameters",
      400,
      "INVALID_PAGINATION"
    );
  }

  return parsed;
};

export const webhookController = {
  // POST /api/v1/webhooks
  createWebhook: (async (req, res) => {
    const userId = getUserId(req);

    const data = req.body as CreateWebhookDTO;

    const result = await webhookService.createWebhook(
      userId,
      data
    );

    res.status(201).json({
      success: true,
      message: "Webhook created successfully",
      data: result,
    });
  }) satisfies RequestHandler,

  // GET /api/v1/webhooks
  getWebhooks: (async (req, res) => {
    const userId = getUserId(req);

    const page = parsePositiveInteger(req.query.page, 1);
    const limit = parsePositiveInteger(req.query.limit, 10);

    const result = await webhookService.getWebhooks(
      userId,
      page,
      limit
    );

    res.status(200).json({
      success: true,
      message: "Webhooks fetched successfully",
      ...result,
    });
  }) satisfies RequestHandler,

  // GET /api/v1/webhooks/:id
  getWebhookById: (async (req, res) => {
    const userId = getUserId(req);
    const webhookId = getWebhookId(req);

    const result = await webhookService.getWebhookById(
      userId,
      webhookId
    );

    res.status(200).json({
      success: true,
      message: "Webhook fetched successfully",
      data: result,
    });
  }) satisfies RequestHandler,

  // PATCH /api/v1/webhooks/:id
  updateWebhook: (async (req, res) => {
    const userId = getUserId(req);
    const webhookId = getWebhookId(req);

    const data = req.body as UpdateWebhookDTO;

    const result = await webhookService.updateWebhook(
      userId,
      webhookId,
      data
    );

    res.status(200).json({
      success: true,
      message: "Webhook updated successfully",
      data: result,
    });
  }) satisfies RequestHandler,

  // PATCH /api/v1/webhooks/:id/status
  updateWebhookStatus: (async (req, res) => {
    const userId = getUserId(req);
    const webhookId = getWebhookId(req);

    const status = req.body?.status;

    if (
      status !== WebhookStatus.ACTIVE &&
      status !== WebhookStatus.INACTIVE
    ) {
      throw new AppError(
        "Status must be ACTIVE or INACTIVE",
        400,
        "INVALID_WEBHOOK_STATUS"
      );
    }

    const result = await webhookService.updateWebhookStatus(
      userId,
      webhookId,
      status
    );

    res.status(200).json({
      success: true,
      message: "Webhook status updated successfully",
      data: result,
    });
  }) satisfies RequestHandler,

  // DELETE /api/v1/webhooks/:id
  deleteWebhook: (async (req, res) => {
    const userId = getUserId(req);
    const webhookId = getWebhookId(req);

    const result = await webhookService.deleteWebhook(
      userId,
      webhookId
    );

    res.status(200).json({
      success: true,
      ...result,
    });
  }) satisfies RequestHandler,

  // POST /api/v1/webhooks/:id/rotate-secret
  rotateWebhookSecret: (async (req, res) => {
    const userId = getUserId(req);
    const webhookId = getWebhookId(req);

    const result = await webhookService.rotateWebhookSecret(
      userId,
      webhookId
    );

    res.status(200).json({
      success: true,
      ...result,
    });
  }) satisfies RequestHandler,
};
