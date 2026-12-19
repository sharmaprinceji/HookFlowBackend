
import { Router } from "express";

import { authenticate } from "../../../shared/middleware/auth.middleware.js";
import { metricsController } from "../controllers/metrics.controller.js";

const router = Router();

// All metrics endpoints require authentication.
router.use(authenticate);

// GET /api/v1/metrics/deliveries
router.get(
    "/deliveries",
    metricsController.getDeliveryMetrics.bind(metricsController)
);

export default router;
