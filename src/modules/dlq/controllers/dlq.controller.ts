
import type {
    Request,
    Response,
    NextFunction,
} from "express";

import { AppError } from "../../../shared/errors/app-errors.js";
import { dlqService } from "../services/dlq.service.js";

export class DlqController {
    async getDeadLetters(
        req: Request,
        res: Response,
        next: NextFunction,
    ): Promise<void> {
        try {
            const userId = req.user?.userId;

            if (!userId) {
                res.status(401).json({
                    success: false,
                    message: "Authentication required",
                });
                return;
            }

            const pageValue = req.query.page;
            const limitValue = req.query.limit;

            const page =
                pageValue === undefined
                    ? 1
                    : typeof pageValue === "string"
                        ? Number(pageValue)
                        : NaN;

            const limit =
                limitValue === undefined
                    ? 20
                    : typeof limitValue === "string"
                        ? Number(limitValue)
                        : NaN;

            const result = await dlqService.getDeadLetters(
                userId,
                page,
                limit,
            );

            res.status(200).json({
                success: true,
                message: "Dead-letter deliveries fetched successfully",
                data: result.data,
                pagination: result.pagination,
            });
        } catch (error) {
            next(error);
        }
    }

    async getDeadLetterById(
        req: Request,
        res: Response,
        next: NextFunction,
    ): Promise<void> {
        try {
            const deliveryId = req.params.id;
            const userId = req.user?.userId;

            if (!userId) {
                res.status(401).json({
                    success: false,
                    message: "Authentication required",
                });
                return;
            }

            if (typeof deliveryId !== "string") {
                res.status(400).json({
                    success: false,
                    message: "Invalid delivery ID",
                });
                return;
            }

            const delivery =
                await dlqService.getDeadLetterById(
                    deliveryId,
                    userId,
                );

            res.status(200).json({
                success: true,
                message: "Dead-letter delivery fetched successfully",
                data: delivery,
            });
        } catch (error) {
            next(error);
        }
    }


    async replayDeadLetter(
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> {
        try {
            const deliveryId = Array.isArray(req.params.id)
                ? req.params.id[0]
                : req.params.id;
            const userId = req.user?.userId;

            if (!deliveryId) {
                throw new AppError(
                    "Delivery ID is required",
                    400,
                    "DELIVERY_ID_REQUIRED"
                );
            }

            if (!userId) {
                throw new AppError(
                    "Unauthorized access",
                    401,
                    "UNAUTHORIZED"
                );
            }

            const result = await dlqService.replayDeadLetter(
                deliveryId,
                userId
            );

            res.status(200).json({
                success: true,
                message: "Dead-letter delivery replay initiated successfully",
                data: result,
            });
        } catch (error) {
            next(error);
        }
    }

}

export const dlqController = new DlqController();
