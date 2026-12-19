
import { Router } from "express";

import { authenticate } from "../../../shared/middleware/auth.middleware.js";
import { deliveryAttemptController } from "../controllers/delivery-attempt.controller.js";

const router = Router();

// All routes require authentication.
router.use(authenticate);

// Get delivery attempt history.
router.get(
    "/:id/attempts",
    deliveryAttemptController.getDeliveryAttempts.bind(
        deliveryAttemptController,
    ),
);

export default router;
