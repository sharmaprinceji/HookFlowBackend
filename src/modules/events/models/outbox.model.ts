
import {
  Schema,
  model,
  Types,
  type HydratedDocument,
} from "mongoose";

export enum OutboxStatus {
  PENDING = "PENDING",
  PROCESSING = "PROCESSING",
  PUBLISHED = "PUBLISHED",
  FAILED = "FAILED",
}

export interface IOutbox {
  eventId: Types.ObjectId;

  status: OutboxStatus;

  attempts: number;

  availableAt: Date;

  lockedAt: Date | null;

  lockToken: string | null;

  publishedAt: Date | null;

  lastError: string | null;

  createdAt: Date;
  updatedAt: Date;
}

export type OutboxDocument = HydratedDocument<IOutbox>;

const outboxSchema = new Schema<IOutbox>(
  {
    eventId: {
      type: Schema.Types.ObjectId,
      ref: "Event",
      required: true,
      immutable: true,
    },

    status: {
      type: String,
      enum: Object.values(OutboxStatus),
      default: OutboxStatus.PENDING,
      required: true,
    },

    attempts: {
      type: Number,
      default: 0,
      min: 0,
      required: true,
    },

    availableAt: {
      type: Date,
      default: Date.now,
      required: true,
    },

    lockedAt: {
      type: Date,
      default: null,
    },

    lockToken: {
      type: String,
      default: null,
      select: false,
    },

    publishedAt: {
      type: Date,
      default: null,
    },

    lastError: {
      type: String,
      default: null,
      maxlength: 2000,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

// One outbox record per event.
outboxSchema.index(
  { eventId: 1 },
  { unique: true }
);

// Efficient pending-event lookup.
outboxSchema.index({
  status: 1,
  availableAt: 1,
  createdAt: 1,
});

// Efficient recovery of stale processing records.
outboxSchema.index({
  status: 1,
  lockedAt: 1,
});

export const OutboxModel = model<IOutbox>(
  "Outbox",
  outboxSchema
);
