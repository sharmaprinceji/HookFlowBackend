
import { env } from "./config/env.js";
import { database } from "./config/database.js";
import { redisManager } from "./config/redis.js";
import { logger } from "./config/logger.js";

import {
    eventQueue,
    closeEventQueue,
} from "./infrastructure/queue/event.queue.js";

import {
    deliveryQueue,
    closeDeliveryQueue,
} from "./infrastructure/queue/delivery.queue.js";

import {
    outboxPublisherWorker,
} from "./infrastructure/workers/outbox-publisher.worker.js";

import {
    startEventConsumerWorker,
    stopEventConsumerWorker,
} from "./infrastructure/workers/event-consumer.worker.js";

import {
    startDeliveryWorker,
    stopDeliveryWorker,
} from "./infrastructure/workers/delivery.worker.js";

import {
    startDeliveryRetryDispatcher,
    stopDeliveryRetryDispatcher,
} from "./infrastructure/workers/delivery-retry-dispatcher.worker.js";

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

        // 2. Initialize application Redis.
        const redis = redisManager.connect();
        await redis.ping();

        logger.info("Application Redis initialized");

        // 3. Initialize Event Queue.
        await eventQueue.waitUntilReady();
        logger.info("Event queue is ready");

        // 4. Initialize Delivery Queue.
        await deliveryQueue.waitUntilReady();
        logger.info("Delivery queue is ready");

        // 5. Start Outbox Publisher Worker.
        outboxPublisherWorker.start();

        // 6. Start Delivery Worker.
        await startDeliveryWorker();

        // 7. Start Event Consumer Worker.
        await startEventConsumerWorker();

        // 8. Start Delivery Retry Dispatcher.
        await startDeliveryRetryDispatcher();

        // 9. Start HTTP server.
        httpServer = await new Promise<Server>((resolve, reject) => {
            const server = app.listen(env.PORT, () => {
                resolve(server);
            });

            server.once("error", reject);
        });

        logger.info(
            { port: env.PORT },
            "HookFlow server started successfully",
        );

    } catch (error) {
        logger.fatal(
            { err: error },
            "HookFlow startup failed",
        );

        await Promise.allSettled([
            stopDeliveryRetryDispatcher(),
            stopEventConsumerWorker(),
            stopDeliveryWorker(),
            outboxPublisherWorker.stop(),
            closeDeliveryQueue(),
            closeEventQueue(),
            redisManager.disconnect(),
            database.disconnect(),
        ]);

        process.exitCode = 1;
    }
};

const shutdown = async (signal: string): Promise<void> => {
    if (isShuttingDown) {
        return;
    }

    isShuttingDown = true;

    logger.info(
        { signal },
        "Graceful shutdown initiated",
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
                "HTTP server shutdown failed",
            );
        }
    }

    // 2. Stop Outbox Publisher Worker.
    try {
        await outboxPublisherWorker.stop();
    } catch (error) {
        shutdownFailed = true;

        logger.error(
            { err: error },
            "Outbox worker shutdown failed",
        );
    }

    // 3. Stop Event Consumer Worker.
    try {
        await stopEventConsumerWorker();
    } catch (error) {
        shutdownFailed = true;

        logger.error(
            { err: error },
            "Event consumer shutdown failed",
        );
    }

    // 4. Stop retry dispatcher.
    try {
        await stopDeliveryRetryDispatcher();
    } catch (error) {
        shutdownFailed = true;

        logger.error(
            { err: error },
            "Delivery retry dispatcher shutdown failed",
        );
    }

    // 5. Stop Delivery Worker.
    try {
        await stopDeliveryWorker();
    } catch (error) {
        shutdownFailed = true;

        logger.error(
            { err: error },
            "Delivery worker shutdown failed",
        );
    }

    // 6. Close infrastructure connections.
    const results = await Promise.allSettled([
        closeDeliveryQueue(),
        closeEventQueue(),
        redisManager.disconnect(),
        database.disconnect(),
    ]);

    for (const result of results) {
        if (result.status === "rejected") {
            shutdownFailed = true;

            logger.error(
                { err: result.reason },
                "Infrastructure shutdown failed",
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
