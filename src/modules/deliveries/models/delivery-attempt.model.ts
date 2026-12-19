import mongoose, {
    Schema,
    model,
    Types,
    type HydratedDocument,
    type InferSchemaType,
} from "mongoose";

export interface IDeliveryAttempt {
    deliveryId: Types.ObjectId;
    userId: Types.ObjectId;
    attemptNumber: number;
    requestUrl: string;
    responseStatusCode?: number;
    responseBody?: string;
    durationMs: number;
    error?: string;
    attemptedAt: Date;
}

const deliveryAttemptSchema = new Schema(
    {
        deliveryId: {
            type: Schema.Types.ObjectId,
            ref: "Delivery",
            required: true,
        },
        userId: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        attemptNumber: {
            type: Number,
            required: true,
            min: 1,
        },
        requestUrl: {
            type: String,
            required: true,
            maxlength: 2048,
        },
        responseStatusCode: {
            type: Number,
            min: 100,
            max: 599,
        },
        responseBody: {
            type: String,
            maxlength: 5000,
        },
        durationMs: {
            type: Number,
            required: true,
            min: 0,
        },
        error: {
            type: String,
            maxlength: 1000,
        },
        attemptedAt: {
            type: Date,
            default: Date.now,
            required: true,
        },
    },
    {
        timestamps: false,
        versionKey: false,
    },
);

deliveryAttemptSchema.index(
    { deliveryId: 1, attemptNumber: 1 },
    { unique: true },
);

deliveryAttemptSchema.index({ userId: 1, attemptedAt: -1 });

export type DeliveryAttemptDocument =
    HydratedDocument<InferSchemaType<typeof deliveryAttemptSchema>>;

export const DeliveryAttemptModel =
    mongoose.models.DeliveryAttempt ||
    model("DeliveryAttempt", deliveryAttemptSchema);
