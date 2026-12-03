
import { env } from "./config/env";
import { database } from "./config/database";
import { redisManager } from "./config/redis";
import { logger } from "./config/logger";

import app from "./app";
import type { Server } from "node:http";

let httpServer: Server | undefined;
let isShuttingDown = false;

const startServer = async (): Promise<void> => {
  try {
    logger.info("Starting HookFlow...");

    await database.connect();

    logger.info("MongoDB initialized");

    // Temporarily disabled until Docker/Redis setup.
    // await redisManager.connect();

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
    logger.fatal({ err: error }, "Server startup failed");

    await redisManager.disconnect().catch(() => {});
    await database.disconnect().catch(() => {});

    process.exitCode = 1;
  }
};

const shutdown = async (signal: string): Promise<void> => {
  if (isShuttingDown) return;

  isShuttingDown = true;

  logger.info({ signal }, "Graceful shutdown initiated");

  try {
    if (httpServer) {
      await new Promise<void>((resolve, reject) => {
        httpServer!.close((error) => {
          if (error) reject(error);
          else resolve();
        });
      });
    }

    await redisManager.disconnect();
    await database.disconnect();

    logger.info("HookFlow shutdown completed");
  } catch (error) {
    logger.error({ err: error }, "Shutdown failed");
    process.exitCode = 1;
  }
};

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));

void startServer();