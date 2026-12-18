
import { Router } from "express";
import { z } from "zod";

import { authenticate } from "../../../shared/middleware/auth.middleware.js";
import { validate } from "../../../shared/middleware/validate.middleware.js";

import { webhookController } from "../controllers/webhook.controller.js";
import { createWebhookSchema } from "../dto/create-webhook.dto.js";
import { updateWebhookSchema } from "../dto/update-webhook.dto.js";

const router = Router();

// Status validation
const updateWebhookStatusSchema = z
  .object({
    status: z.enum(["ACTIVE", "INACTIVE"]),
  })
  .strict();

// All webhook routes require authentication.
router.use(authenticate);

// Create webhook
router.post(
  "/",
  validate(createWebhookSchema),
  webhookController.createWebhook
);

// List user's webhooks
router.get(
  "/",
  webhookController.getWebhooks
);

// Update webhook status
router.patch(
  "/:id/status",
  validate(updateWebhookStatusSchema),
  webhookController.updateWebhookStatus
);

// Rotate signing secret
router.post(
  "/:id/rotate-secret",
  webhookController.rotateWebhookSecret
);

// Update webhook configuration
router.patch(
  "/:id",
  validate(updateWebhookSchema),
  webhookController.updateWebhook
);

// Get webhook details
router.get(
  "/:id",
  webhookController.getWebhookById
);

// Delete webhook
router.delete(
  "/:id",
  webhookController.deleteWebhook
);

export default router;
