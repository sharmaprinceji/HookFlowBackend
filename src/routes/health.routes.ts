
import { Router } from "express";
import mongoose from "mongoose";
import { redisManager } from "../config/redis.js";

const router = Router();

// Liveness: Node process is running
router.get("/live", (_req, res) => {
  res.status(200).json({
    success: true,
    status: "alive",
    timestamp: new Date().toISOString(),
  });
});

// Readiness: Required infrastructure is available
router.get("/ready", (_req, res) => {
  const mongodb = mongoose.connection.readyState === 1;
  const redis = redisManager.isReady();

  const ready = mongodb && redis;

  res.status(ready ? 200 : 503).json({
    success: ready,
    status: ready ? "ready" : "not_ready",
    services: {
      mongodb: mongodb ? "connected" : "disconnected",
      redis: redis ? "connected" : "disconnected",
    },
    timestamp: new Date().toISOString(),
  });
});

export default router;
