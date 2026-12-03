
import { Router, Request, Response } from "express";
import mongoose from "mongoose";
import { redisManager } from "../../config/redis";

const router = Router();

router.get("/", (_req: Request, res: Response) => {
  const mongoStatus =
    mongoose.connection.readyState === 1;

  const redisStatus = redisManager.isReady();

  const isHealthy = mongoStatus && redisStatus;

  return res.status(isHealthy ? 200 : 503).json({
    success: isHealthy,
    message: isHealthy
      ? "HookFlow is healthy"
      : "HookFlow infrastructure is not fully healthy",
    timestamp: new Date().toISOString(),
    services: {
      mongodb: mongoStatus ? "connected" : "disconnected",
      redis: redisStatus ? "connected" : "disconnected",
    },
  });
});

export default router;
