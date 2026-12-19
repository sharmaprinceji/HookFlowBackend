
import { Types } from "mongoose";

import {
  AuditLogModel,
  type IAuditLog,
} from "../models/audit-log.model.js";

export interface ListAuditLogsQuery {
  page: number;
  limit: number;
  action?: string;
  actorId?: string;
  targetUserId?: string;
}

export type CreateAuditLogInput = Pick<
  IAuditLog,
  | "actorId"
  | "targetUserId"
  | "action"
  | "metadata"
  | "ipAddress"
  | "userAgent"
>;

class AuditLogRepository {
  async create(data: CreateAuditLogInput) {
    return AuditLogModel.create(data);
  }

  async findAll(query: ListAuditLogsQuery) {
    const {
      page,
      limit,
      action,
      actorId,
      targetUserId,
    } = query;

    const filter: Record<string, unknown> = {};

    if (action) filter.action = action;

    if (actorId) {
      filter.actorId = new Types.ObjectId(actorId);
    }

    if (targetUserId) {
      filter.targetUserId = new Types.ObjectId(targetUserId);
    }

    const [logs, total] = await Promise.all([
      AuditLogModel.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),

      AuditLogModel.countDocuments(filter),
    ]);

    return { logs, total };
  }

  async findById(id: string) {
    if (!Types.ObjectId.isValid(id)) return null;

    return AuditLogModel.findById(id).lean();
  }
}

export const auditLogRepository = new AuditLogRepository();
