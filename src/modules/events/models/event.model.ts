
import {
  Schema,
  model,
  Types,
  type HydratedDocument,
} from "mongoose";

export enum EventStatus {
  RECEIVED = "RECEIVED",
  QUEUED = "QUEUED",
  PROCESSING = "PROCESSING",
  COMPLETED = "COMPLETED",
  FAILED = "FAILED",
}

export interface IEvent {
  userId: Types.ObjectId;
  eventName: string;
  payload: Record<string, unknown>;
  payloadHash: string;
  idempotencyKey: string;
  status: EventStatus;
  createdAt: Date;
  updatedAt: Date;
}

export type EventDocument = HydratedDocument<IEvent>;

const eventSchema = new Schema<IEvent>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    eventName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
      index: true,
    },

    payload: {
      type: Schema.Types.Mixed,
      required: true,
    },

    payloadHash: {
      type: String,
      required: true,
      select: false,
    },

    idempotencyKey: {
      type: String,
      required: true,
      trim: true,
      maxlength: 255,
    },

    status: {
      type: String,
      enum: Object.values(EventStatus),
      default: EventStatus.RECEIVED,
      required: true,
      index: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

// Unique idempotency key per user.
eventSchema.index(
  { userId: 1, idempotencyKey: 1 },
  { unique: true }
);

// Event history.
eventSchema.index({
  userId: 1,
  createdAt: -1,
});

// Filter events by name and status.
eventSchema.index({
  userId: 1,
  eventName: 1,
  status: 1,
});

export const EventModel = model<IEvent>(
  "Event",
  eventSchema
);
