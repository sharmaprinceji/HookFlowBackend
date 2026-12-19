
import {
  Schema,
  model,
  Types,
  type HydratedDocument,
} from "mongoose";

export enum AuditAction {
  USER_ROLE_UPDATED = "USER_ROLE_UPDATED",
  USER_STATUS_UPDATED = "USER_STATUS_UPDATED",
  USER_DELETED = "USER_DELETED",
  USER_PASSWORD_CHANGED = "USER_PASSWORD_CHANGED",
  USER_ACCOUNT_DEACTIVATED = "USER_ACCOUNT_DEACTIVATED",
}

export interface IAuditLog {
  actorId: Types.ObjectId;
  targetUserId: Types.ObjectId | null;
  action: AuditAction;
  metadata: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
  createdAt: Date;
}

export type AuditLogDocument = HydratedDocument<IAuditLog>;

const auditLogSchema = new Schema<IAuditLog>(
  {
    actorId: {
      type: Schema.Types.ObjectId,
      required: true,
      index: true,
    },

    targetUserId: {
      type: Schema.Types.ObjectId,
      default: null,
      index: true,
    },

    action: {
      type: String,
      enum: Object.values(AuditAction),
      required: true,
    },

    metadata: {
      type: Schema.Types.Mixed,
      default: {},
    },

    ipAddress: String,
    userAgent: String,
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
  }
);

auditLogSchema.index({ createdAt: -1 });

export const AuditLogModel = model<IAuditLog>(
  "AuditLog",
  auditLogSchema
);
