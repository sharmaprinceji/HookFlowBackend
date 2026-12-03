
import jwt, { type SignOptions } from "jsonwebtoken";
import { env } from "../../config/env.js";

export interface JwtPayload {
  userId: string;
  email: string;
}

const ACCESS_TOKEN_EXPIRY = "15m";
const REFRESH_TOKEN_EXPIRY = "7d";

export const generateAccessToken = (
  payload: JwtPayload
): string => {
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, {
    expiresIn: ACCESS_TOKEN_EXPIRY,
    issuer: "hookflow",
    audience: "hookflow-api",
  });
};

export const generateRefreshToken = (
  payload: JwtPayload
): string => {
  return jwt.sign(payload, env.JWT_REFRESH_SECRET, {
    expiresIn: REFRESH_TOKEN_EXPIRY,
    issuer: "hookflow",
    audience: "hookflow-api",
  });
};

export const verifyAccessToken = (
  token: string
): JwtPayload => {
  return jwt.verify(token, env.JWT_ACCESS_SECRET, {
    issuer: "hookflow",
    audience: "hookflow-api",
  }) as JwtPayload;
};

export const verifyRefreshToken = (
  token: string
): JwtPayload => {
  return jwt.verify(token, env.JWT_REFRESH_SECRET, {
    issuer: "hookflow",
    audience: "hookflow-api",
  }) as JwtPayload;
};
