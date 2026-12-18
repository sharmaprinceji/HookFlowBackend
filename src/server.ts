
import { env } from "./config/env.js";
import { database } from "./config/database.js";
import { redisManager } from "./config/redis.js";
import { logger } from "./config/logger.js";

import { eventQueue, closeEventQueue } from "./infrastructure/queue/event.queue.js";
import { outboxPublisherWorker } from "./infrastructure/workers/outbox-publisher.worker.js";

import app from "./app.js";
import type { Server } from "node:http";

let httpServer: Server | undefined;
let isShuttingDown = false;

const startServer = async (): Promise<void> => {
  try {
    logger.info("Starting HookFlow...");

    // 1. Initialize MongoDB.
    await database.connect();
    logger.info("MongoDB initialized");

    // 2. Initialize Redis for application operations.
    const redis = redisManager.connect();
    await redis.ping();
    logger.info("Application Redis initialized");

    // 3. Wait for the dedicated BullMQ Redis connection.
    await eventQueue.waitUntilReady();
    logger.info("BullMQ Redis initialized");

    // 4. Start Outbox publisher worker.
    outboxPublisherWorker.start();

    // 5. Start HTTP server.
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
    logger.fatal({ err: error }, "HookFlow startup failed");

    await Promise.allSettled([
      outboxPublisherWorker.stop(),
      closeEventQueue(),
      redisManager.disconnect(),
      database.disconnect(),
    ]);

    process.exitCode = 1;
  }
};

const shutdown = async (signal: string): Promise<void> => {
  if (isShuttingDown) return;

  isShuttingDown = true;

  logger.info({ signal }, "Graceful shutdown initiated");

  let shutdownFailed = false;

  // 1. Stop the Outbox publisher.
  try {
    await outboxPublisherWorker.stop();
  } catch (error) {
    shutdownFailed = true;
    logger.error({ err: error }, "Outbox worker shutdown failed");
  }

  // 2. Stop accepting new HTTP requests.
  if (httpServer) {
    const server = httpServer;
    httpServer = undefined;

    try {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => {
          if (error) reject(error);
          else resolve();
        });
      });

      logger.info("HTTP server closed");
    } catch (error) {
      shutdownFailed = true;
      logger.error({ err: error }, "HTTP server shutdown failed");
    }
  }

  // 3. Close queue and infrastructure connections.
  const results = await Promise.allSettled([
    closeEventQueue(),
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

// Operating system termination signals.
process.on("SIGINT", () => {
  void shutdown("SIGINT");
});

process.on("SIGTERM", () => {
  void shutdown("SIGTERM");
});

// Start application.
void startServer();
