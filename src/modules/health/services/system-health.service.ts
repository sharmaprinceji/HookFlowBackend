
import os from "node:os";

import { systemHealthRepository } from "../repositories/system-health.repository.js";

export class SystemHealthService {
    async getSystemHealth() {
        const infrastructureHealth =
            await systemHealthRepository.getSystemHealth();

        const memoryUsage = process.memoryUsage();

        const totalMemory = os.totalmem();
        const freeMemory = os.freemem();

        const application = {
            name: "HookFlow API",
            environment: process.env.NODE_ENV ?? "development",
            uptimeSeconds: Math.floor(process.uptime()),
            nodeVersion: process.version,
            platform: process.platform,
            memory: {
                rssMB: Number((memoryUsage.rss / 1024 / 1024).toFixed(2)),
                heapUsedMB: Number(
                    (memoryUsage.heapUsed / 1024 / 1024).toFixed(2),
                ),
                heapTotalMB: Number(
                    (memoryUsage.heapTotal / 1024 / 1024).toFixed(2),
                ),
                externalMB: Number(
                    (memoryUsage.external / 1024 / 1024).toFixed(2),
                ),
            },
            systemMemory: {
                totalMB: Number((totalMemory / 1024 / 1024).toFixed(2)),
                freeMB: Number((freeMemory / 1024 / 1024).toFixed(2)),
                usedPercentage: Number(
                    (((totalMemory - freeMemory) / totalMemory) * 100).toFixed(2),
                ),
            },
        };

        return {
            status: infrastructureHealth.status,
            checkedAt: infrastructureHealth.checkedAt,
            application,
            components: infrastructureHealth.components,
        };
    }
}

export const systemHealthService = new SystemHealthService();
