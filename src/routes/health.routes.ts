
import { Router, type Request, type Response } from "express";
import { systemHealthController } from "../modules/health/controllers/system-health.controller.js";

const router = Router();

// Detailed infrastructure and application health.
router.get(
    "/",
    systemHealthController.getSystemHealth.bind(systemHealthController),
);

// Liveness check.
router.get(
    "/live",
    (_req: Request, res: Response) => {
        return res.status(200).json({
            success: true,
            status: "alive",
            service: "hookflow-backend",
            timestamp: new Date().toISOString(),
        });
    },
);

export default router;
