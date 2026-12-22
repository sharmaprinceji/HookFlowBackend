
import express from "express";
import helmet from "helmet";
import cors from "cors";
import compression from "compression";
import cookieParser from "cookie-parser";
import { pinoHttp } from "pino-http";

import { env } from "./config/env.js";
import { logger } from "./config/logger.js";

import healthRoutes from "./shared/routes/health.routes.js";
import authRoutes from "./modules/auth/routes/auth.routes.js"; 
import healthroutes from "./routes/health.routes.js";
import userRoutes from "./modules/users/routes/user.routes.js";
import auditLogRoutes from "./modules/users/routes/audit-log.routes.js";
import webhookRoutes from "./modules/webhooks/routes/webhook.routes.js";
import apiKeyRoutes from "./modules/api-keys/routes/api-key.routes.js";
import eventRoutes from "./modules/events/routes/event.routes.js";
import deliveryAttemptRoutes from "./modules/deliveries/routes/delivery-attempt.routes.js";
import dlqRoutes from "./modules/dlq/routes/dlq.routes.js";
import metricsRoutes from "./modules/metrics/routes/metrics.routes.js";
import deliveryLogsRoutes from "./modules/deliveries/routes/delivery-logs.routes.js";
import webhookHealthRoutes from "./modules/webhooks/routes/webhook-health.routes.js";
import aiRoutes from "./ai/routes/ai.routes.js";





const app = express();
// Trust only the local Nginx reverse proxy
app.set("trust proxy", "loopback");

// Security middleware
app.use(helmet());

app.use(
  cors({
    origin:
      env.NODE_ENV === "production"
        ? process.env.FRONTEND_URL
        : ["http://localhost:5173", "http://localhost:3000"],
    credentials: true,
  })
);

// Performance middleware
app.use(compression());

// Request parsing
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));
app.use(cookieParser());

// HTTP request logging
app.use(
  pinoHttp({
    logger,
    autoLogging: true,
  })
);

// Health routes
app.use("/health", healthRoutes);

app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/health",healthroutes);
// Mount the more specific path before /users/:id to avoid route shadowing.
app.use("/api/v1/users/audit-logs", auditLogRoutes);
app.use("/api/v1/users", userRoutes);
app.use("/api/v1/webhooks", webhookRoutes);
app.use("/api/v1/api-keys", apiKeyRoutes);
app.use("/api/v1/events", eventRoutes);
app.use("/api/v1/deliveries", deliveryAttemptRoutes);
app.use("/api/v1/dlq", dlqRoutes);
app.use("/api/v1/metrics", metricsRoutes);
app.use("/api/v1/deliveries", deliveryLogsRoutes);
app.use("/api/v1/webhooks", webhookHealthRoutes);
app.use("/api/v1/ai", aiRoutes);



// Root route
app.get("/", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "Welcome to HookFlow API",
    version: "1.0.0",
  });
});

// 404 handler
app.use((_req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found",
  });
});

// Global error handler
app.use(
  (
    error: Error,
    req: express.Request,
    res: express.Response,
    _next: express.NextFunction
  ) => {
    req.log.error({ err: error }, "Request failed");

    res.status(500).json({
      success: false,
      message:
        env.NODE_ENV === "production"
          ? "Internal server error"
          : error.message,
    });
  }
);

export default app;
