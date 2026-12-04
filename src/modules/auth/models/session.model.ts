
import {
  Schema,
  model,
  Types,
  type HydratedDocument,
} from "mongoose";

export interface IAuthSession {
  userId: Types.ObjectId;
  refreshTokenHash: string;
  expiresAt: Date;
  revokedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export type AuthSessionDocument = HydratedDocument<IAuthSession>;

const sessionSchema = new Schema<IAuthSession>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    refreshTokenHash: {
      type: String,
      required: true,
      select: false,
    },

    expiresAt: {
      type: Date,
      required: true,
    },

    revokedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

// Automatically remove expired sessions.
sessionSchema.index(
  { expiresAt: 1 },
  { expireAfterSeconds: 0 }
);

// Useful for retrieving a user's active sessions.
sessionSchema.index({
  userId: 1,
  revokedAt: 1,
});

export const AuthSessionModel = model<IAuthSession>(
  "AuthSession",
  sessionSchema
);
