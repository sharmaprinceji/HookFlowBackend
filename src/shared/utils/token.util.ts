import { createHash } from "node:crypto";
import { Types } from "mongoose";

export const hashRefreshToken = (token: string): string => {
  if (!token) {
    throw new Error("Refresh token is required");
  }

  return createHash("sha256").update(token).digest("hex");
};

export const generateSessionId = (): string => {
  return new Types.ObjectId().toString();
};