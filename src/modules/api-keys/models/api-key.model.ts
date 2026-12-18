
import {
  Schema,
  model,
  Types,
  type HydratedDocument,
} from "mongoose";

export enum ApiKeyStatus {
  ACTIVE = "ACTIVE",
  REVOKED = "REVOKED",
}

export interface IApiKey {
  userId: Types.ObjectId;
  name: string;
  keyPrefix: string;
  keyHash: string;
  status: ApiKeyStatus;
  lastUsedAt: Date | null;
  expiresAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export type ApiKeyDocument = HydratedDocument<IApiKey>;

const apiKeySchema = new Schema<IApiKey>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },

    keyPrefix: {
      type: String,
      required: true,
      immutable: true,
    },

    keyHash: {
      type: String,
      required: true,
      unique: true,
      select: false,
      immutable: true,
    },

    status: {
      type: String,
      enum: Object.values(ApiKeyStatus),
      default: ApiKeyStatus.ACTIVE,
      required: true,
    },

    lastUsedAt: {
      type: Date,
      default: null,
    },

    expiresAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

apiKeySchema.index({
  userId: 1,
  createdAt: -1,
});

apiKeySchema.index({
  userId: 1,
  status: 1,
});

apiKeySchema.index({
  keyPrefix: 1,
});

export const ApiKeyModel = model<IApiKey>(
  "ApiKey",
  apiKeySchema
);
