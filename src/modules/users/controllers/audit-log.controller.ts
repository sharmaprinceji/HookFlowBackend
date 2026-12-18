
import type {
  Request,
  Response,
  NextFunction,
} from "express";

import { Types } from "mongoose";

import { auditLogRepository } from "../repositories/audit-log.repository.js";
import { listAuditLogsSchema } from "../dto/list-audit-logs.dto.js";
import { AppError } from "../../../shared/errors/app-errors.js";

class AuditLogController {
  list = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const parsed = listAuditLogsSchema.safeParse(req.query);

      if (!parsed.success) {
        throw new AppError(
          "Invalid audit log filters",
          400,
          "VALIDATION_ERROR"
        );
      }

      const result = await auditLogRepository.findAll(
        parsed.data
      );

      const totalPages = Math.ceil(
        result.total / parsed.data.limit
      );

      res.status(200).json({
        success: true,
        message: "Audit logs retrieved successfully",
        data: result.logs,
        pagination: {
          total: result.total,
          page: parsed.data.page,
          limit: parsed.data.limit,
          totalPages,
          hasNextPage: parsed.data.page < totalPages,
          hasPreviousPage: parsed.data.page > 1,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  getById = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const id = req.params.id;

      if (
        typeof id !== "string" ||
        !Types.ObjectId.isValid(id)
      ) {
        throw new AppError(
          "Invalid audit log ID",
          400,
          "INVALID_AUDIT_LOG_ID"
        );
      }

      const log = await auditLogRepository.findById(id);

      if (!log) {
        throw new AppError(
          "Audit log not found",
          404,
          "AUDIT_LOG_NOT_FOUND"
        );
      }

      res.status(200).json({
        success: true,
        message: "Audit log retrieved successfully",
        data: log,
      });
    } catch (error) {
      next(error);
    }
  };
}

export const auditLogController = new AuditLogController();
