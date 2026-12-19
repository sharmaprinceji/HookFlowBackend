
import {
    Schema,
    model,
    Types,
    type HydratedDocument,
} from "mongoose";

export enum DeliveryStatus {
    PENDING = "PENDING",
    PROCESSING = "PROCESSING",
    SUCCEEDED = "SUCCEEDED",
    RETRYING = "RETRYING",
    FAILED = "FAILED",
}

export interface IDelivery {
    userId: Types.ObjectId;
    eventId: Types.ObjectId;
    webhookId: Types.ObjectId;

    status: DeliveryStatus;

    attempts: number;
    maxAttempts: number;

    nextAttemptAt: Date;
    lastAttemptAt?: Date;
    deliveredAt?: Date;

    failedAt?: Date;
    replayCount: number;
    lastReplayedAt?: Date;

    lockedAt?: Date;
    lockToken?: string;

    responseStatusCode?: number;
    lastError?: string;

    createdAt: Date;
    updatedAt: Date;
}

export type DeliveryDocument = HydratedDocument<IDelivery>;

const deliverySchema = new Schema<IDelivery>(
    {
        userId: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        eventId: {
            type: Schema.Types.ObjectId,
            ref: "Event",
            required: true,
        },

        webhookId: {
            type: Schema.Types.ObjectId,
            ref: "Webhook",
            required: true,
        },

        status: {
            type: String,
            enum: Object.values(DeliveryStatus),
            default: DeliveryStatus.PENDING,
            required: true,
        },

        attempts: {
            type: Number,
            default: 0,
            min: 0,
            required: true,
        },

        maxAttempts: {
            type: Number,
            default: 10,
            min: 1,
            required: true,
        },

        nextAttemptAt: {
            type: Date,
            default: Date.now,
            required: true,
        },

        lastAttemptAt: {
            type: Date,
        },

        deliveredAt: {
            type: Date,
        },

        failedAt: {
            type: Date,
        },

        replayCount: {
            type: Number,
            default: 0,
            min: 0,
            required: true,
        },

        lastReplayedAt: {
            type: Date,
        },

        lockedAt: {
            type: Date,
        },

        lockToken: {
            type: String,
            select: false,
        },

        responseStatusCode: {
            type: Number,
            min: 100,
            max: 599,
        },

        lastError: {
            type: String,
            maxlength: 1000,
        },
    },
    {
        timestamps: true,
        versionKey: false,
    },
);

// Prevent duplicate delivery records for the same event and webhook.
deliverySchema.index(
    { eventId: 1, webhookId: 1 },
    { unique: true },
);

// Find deliveries belonging to a user.
deliverySchema.index({
    userId: 1,
    createdAt: -1,
});

// Find pending and retryable deliveries.
deliverySchema.index({
    status: 1,
    nextAttemptAt: 1,
});

// Recover deliveries abandoned by crashed workers.
deliverySchema.index({
    status: 1,
    lockedAt: 1,
});

// Efficiently query a user's dead-letter deliveries.
deliverySchema.index({
    userId: 1,
    status: 1,
    failedAt: -1,
});

export const DeliveryModel = model<IDelivery>(
    "Delivery",
    deliverySchema,
);
