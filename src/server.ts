
import { env } from "./config/env.js";
import { database } from "./config/database.js";
import { redisManager } from "./config/redis.js";
import { logger } from "./config/logger.js";

import app from "./app.js";
import type { Server } from "node:http";

let httpServer: Server | undefined;
let isShuttingDown = false;

const startServer = async (): Promise<void> => {
  try {
    logger.info("Starting HookFlow...");

    // 1. Initialize MongoDB
    await database.connect();

    logger.info("MongoDB initialized");

    // 2. Redis is optional until infrastructure setup is completed.
    // Enable this when Redis is available.
    // await redisManager.connect();

    if (env.NODE_ENV === "production") {
      const redis = redisManager.connect();

      // Wait until Redis is reachable before accepting requests.
      await redis.ping();

      logger.info("Redis initialized");
    }

    // 3. Start HTTP server only after required dependencies are ready.
    httpServer = await new Promise<Server>((resolve, reject) => {
      const server = app.listen(env.PORT, () => {
        resolve(server);
      });

      server.once("error", reject);
    });

    logger.info(
      { port: env.PORT },
      "HookFlow server started successfully"
    );
  } catch (error) {
    logger.fatal(
      { err: error },
      "HookFlow startup failed"
    );

    // Attempt cleanup even when startup fails.
    await Promise.allSettled([
      redisManager.disconnect(),
      database.disconnect(),
    ]);

    process.exitCode = 1;
  }
};

const shutdown = async (signal: string): Promise<void> => {
  if (isShuttingDown) return;

  isShuttingDown = true;

  logger.info(
    { signal },
    "Graceful shutdown initiated"
  );

  let shutdownFailed = false;

  // 1. Stop accepting new HTTP requests.
  if (httpServer) {
    const server = httpServer;
    httpServer = undefined;

    try {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => {
          if (error) {
            reject(error);
          } else {
            resolve();
          }
        });
      });

      logger.info("HTTP server closed");
    } catch (error) {
      shutdownFailed = true;

      logger.error(
        { err: error },
        "HTTP server shutdown failed"
      );
    }
  }

  // 2. Close infrastructure connections independently.
  const results = await Promise.allSettled([
    redisManager.disconnect(),
    database.disconnect(),
  ]);

  for (const result of results) {
    if (result.status === "rejected") {
      shutdownFailed = true;

      logger.error(
        { err: result.reason },
        "Infrastructure shutdown failed"
      );
    }
  }

  if (shutdownFailed) {
    logger.error("HookFlow shutdown completed with errors");
    process.exitCode = 1;
    return;
  }

  logger.info("HookFlow shutdown completed successfully");
};

// Handle operating system termination signals.
process.on("SIGINT", () => {
  void shutdown("SIGINT");
});

process.on("SIGTERM", () => {
  void shutdown("SIGTERM");
});

// Start application.
void startServer();
