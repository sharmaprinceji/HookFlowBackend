
import { z } from "zod";
import { AuditAction } from "../models/audit-log.model.js";

export const listAuditLogsSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),

  limit: z.coerce.number().int().min(1).max(100).default(20),

  action: z.enum(AuditAction).optional(),

  actorId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),

  targetUserId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
});

export type ListAuditLogsDTO = z.infer<
  typeof listAuditLogsSchema
>;
