
import { Types } from "mongoose";

import {
  AuditAction,
} from "../models/audit-log.model.js";

import { auditLogRepository } from "../repositories/audit-log.repository.js";

export interface AuditContext {
  actorId: string;
  targetUserId?: string | null;
  ipAddress?: string;
  userAgent?: string;
}

class AuditLogService {
  async record(
    action: AuditAction,
    context: AuditContext,
    metadata: Record<string, unknown> = {},
  ): Promise<void> {
    await auditLogRepository.create({
      actorId: new Types.ObjectId(context.actorId),

      targetUserId: context.targetUserId
        ? new Types.ObjectId(context.targetUserId)
        : null,

      action,
      metadata,
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
    });
  }
}

export const auditLogService = new AuditLogService();
