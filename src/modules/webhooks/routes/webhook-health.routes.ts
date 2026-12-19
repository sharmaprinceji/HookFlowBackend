
import { Router } from "express";
import { authenticate } from "../../../shared/middleware/auth.middleware.js";
import { webhookHealthController } from "../controllers/webhook-health.controller.js";

const router = Router();

router.use(authenticate);

router.get(
    "/:id/health",
    webhookHealthController.getWebhookHealth.bind(webhookHealthController),
);

export default router;
