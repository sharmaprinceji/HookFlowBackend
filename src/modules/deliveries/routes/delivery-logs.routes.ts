
import { Router } from "express";
import { authenticate } from "../../../shared/middleware/auth.middleware.js";
import { deliveryLogsController } from "../controllers/delivery-logs.controller.js";

const router = Router();

router.use(authenticate);

router.get(
    "/:id/logs",
    deliveryLogsController.getDeliveryTimeline.bind(deliveryLogsController)
);

export default router;
