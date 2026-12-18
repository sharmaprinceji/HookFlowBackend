
import {
  Schema,
  model,
  Types,
  type HydratedDocument,
} from "mongoose";

export enum WebhookStatus {
  ACTIVE = "ACTIVE",
  INACTIVE = "INACTIVE",
}

export interface IWebhook {
  userId: Types.ObjectId;
  name: string;
  url: string;
  description?: string;
  events: string[];
  status: WebhookStatus;
  secretEncrypted: string;
  createdAt: Date;
  updatedAt: Date;
}

export type WebhookDocument = HydratedDocument<IWebhook>;

const webhookSchema = new Schema<IWebhook>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },

    url: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2048,
    },

    description: {
      type: String,
      trim: true,
      maxlength: 500,
    },

    events: {
      type: [String],
      required: true,
      default: [],
    },

    status: {
      type: String,
      enum: Object.values(WebhookStatus),
      default: WebhookStatus.ACTIVE,
      required: true,
    },

    secretEncrypted: {
      type: String,
      required: true,
      select: false,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

// Efficient user-specific queries.
webhookSchema.index({ userId: 1, createdAt: -1 });

// Efficient filtering of active subscriptions.
webhookSchema.index({ userId: 1, status: 1 });

// Prevent duplicate event subscriptions on a single webhook.
webhookSchema.index({ userId: 1, events: 1 });

export const WebhookModel = model<IWebhook>(
  "Webhook",
  webhookSchema
);
