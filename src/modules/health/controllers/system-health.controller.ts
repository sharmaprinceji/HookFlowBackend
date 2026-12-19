
import type { Request, Response, NextFunction } from "express";

import { systemHealthService } from "../services/system-health.service.js";

export class SystemHealthController {
    async getSystemHealth(
        _req: Request,
        res: Response,
        next: NextFunction,
    ): Promise<void> {
        try {
            const result = await systemHealthService.getSystemHealth();

            const httpStatus = result.status === "HEALTHY" ? 200 : 503;

            res.status(httpStatus).json({
                success: result.status === "HEALTHY",
                message:
                    result.status === "HEALTHY"
                        ? "System is healthy"
                        : "One or more system components are unhealthy",
                data: result,
            });
        } catch (error) {
            next(error);
        }
    }
}

export const systemHealthController = new SystemHealthController();
