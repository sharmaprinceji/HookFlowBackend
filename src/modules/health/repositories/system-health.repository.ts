
import mongoose from "mongoose";
import type { Queue } from "bullmq";

import { redisManager } from "../../../config/redis.js";

import { eventQueue } from "../../../infrastructure/queue/event.queue.js";
import { deliveryQueue } from "../../../infrastructure/queue/delivery.queue.js";
import { workerHealthRegistry } from "../../../infrastructure/workers/worker-health.registry.js";

type ComponentStatus = "HEALTHY" | "UNHEALTHY";

export class SystemHealthRepository {
    private async checkMongoDB() {
        try {
            if (
                mongoose.connection.readyState !== 1 ||
                !mongoose.connection.db
            ) {
                throw new Error("MongoDB is not connected");
            }

            await mongoose.connection.db.admin().ping();

            return {
                status: "HEALTHY" as ComponentStatus,
                message: "MongoDB connection is healthy",
            };
        } catch {
            return {
                status: "UNHEALTHY" as ComponentStatus,
                message: "MongoDB is unavailable",
            };
        }
    }

    private async checkApplicationRedis() {
        try {
            if (!redisManager.isReady()) {
                throw new Error("Application Redis is not ready");
            }

            await redisManager.getClient().ping();

            return {
                status: "HEALTHY" as ComponentStatus,
                message: "Application Redis is healthy",
            };
        } catch {
            return {
                status: "UNHEALTHY" as ComponentStatus,
                message: "Application Redis is unavailable",
            };
        }
    }

    private async checkQueue(queue: Queue) {
        try {
            const counts = await queue.getJobCounts(
                "waiting",
                "active",
                "completed",
                "failed",
                "delayed",
            );

            return {
                status: "HEALTHY" as ComponentStatus,
                counts,
            };
        } catch {
            return {
                status: "UNHEALTHY" as ComponentStatus,
                message: "Queue is unavailable",
            };
        }
    }

    private checkWorkers() {
        const workers = workerHealthRegistry.getSnapshot();

        const allRunning = workers.every(
            (worker) => worker.status === "RUNNING",
        );

        return {
            status: allRunning
                ? ("HEALTHY" as ComponentStatus)
                : ("UNHEALTHY" as ComponentStatus),
            message: allRunning
                ? "All workers are running"
                : "One or more workers are not running",
            workers,
        };
    }

    async getSystemHealth() {
        const [
            mongodb,
            applicationRedis,
            eventQueueHealth,
            deliveryQueueHealth,
        ] = await Promise.all([
            this.checkMongoDB(),
            this.checkApplicationRedis(),
            this.checkQueue(eventQueue),
            this.checkQueue(deliveryQueue),
        ]);

        const workersHealth = this.checkWorkers();

        const components = {
            mongodb,
            applicationRedis,
            eventQueue: eventQueueHealth,
            deliveryQueue: deliveryQueueHealth,
            workers: workersHealth,
        };

        const allHealthy = Object.values(components).every(
            (component) => component.status === "HEALTHY",
        );

        return {
            status: allHealthy ? "HEALTHY" : "DEGRADED",
            checkedAt: new Date(),
            components,
        };
    }
}

export const systemHealthRepository = new SystemHealthRepository();
