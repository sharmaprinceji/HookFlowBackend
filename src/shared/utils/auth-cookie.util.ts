
import type { CookieOptions, Response } from "express";
import { env } from "../../config/env.js";

export const REFRESH_TOKEN_COOKIE = "refreshToken";

const REFRESH_TOKEN_MAX_AGE = 7 * 24 * 60 * 60 * 1000;

const cookieOptions: CookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/api/v1/auth",
  maxAge: REFRESH_TOKEN_MAX_AGE,
};

export const setRefreshTokenCookie = (
  res: Response,
  token: string
): void => {
  res.cookie(REFRESH_TOKEN_COOKIE, token, cookieOptions);
};

export const clearRefreshTokenCookie = (
  res: Response
): void => {
  res.clearCookie(REFRESH_TOKEN_COOKIE, {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/v1/auth",
  });
};
