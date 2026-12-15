
import { Router, type Request, type Response } from "express";
import mongoose from "mongoose";
import { redisManager } from "../../config/redis.js";

const router = Router();

// Liveness check
// Indicates whether the application process is alive.
router.get(
  "/live",
  (_req: Request, res: Response) => {
    return res.status(200).json({
      success: true,
      status: "alive",
      service: "hookflow-backend",
      timestamp: new Date().toISOString(),
    });
  }
);

// Readiness check
// Indicates whether required infrastructure is available.
router.get(
  "/ready",
  (_req: Request, res: Response) => {
    const mongoReady =
      mongoose.connection.readyState === 1;

    // Redis is optional until Redis integration is enabled.
    const redisRequired = false;

    const redisReady = redisManager.isReady();

    const isReady =
      mongoReady && (!redisRequired || redisReady);

    return res.status(isReady ? 200 : 503).json({
      success: isReady,
      status: isReady ? "ready" : "not_ready",
      service: "hookflow-backend",
      timestamp: new Date().toISOString(),
      dependencies: {
        mongodb: mongoReady ? "connected" : "disconnected",
        redis: redisRequired
          ? redisReady
            ? "connected"
            : "disconnected"
          : "optional",
      },
    });
  }
);

export default router;
