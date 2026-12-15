
import { rateLimit } from "express-rate-limit";
import { RedisStore, type RedisReply } from "rate-limit-redis";

import { env } from "../../config/env.js";
import { redisManager } from "../../config/redis.js";

const FIFTEEN_MINUTES = 15 * 60 * 1000;
const ONE_HOUR = 60 * 60 * 1000;

/**
 * Each limiter gets its own RedisStore and key prefix.
 * Development and test environments use express-rate-limit's
 * default in-memory store.
 */
const createRedisStore = (prefix: string): RedisStore => {
  return new RedisStore({
    prefix,
    sendCommand: (command: string, ...args: string[]) => {
      const client = redisManager.getClient();

      return client.call(
        command,
        ...args
      ) as Promise<RedisReply>;
    },
  });
};

const createAuthLimiter = ({
  windowMs,
  limit,
  message,
  prefix,
}: {
  windowMs: number;
  limit: number;
  message: string;
  prefix: string;
}) => {
  return rateLimit({
    windowMs,
    limit,

    standardHeaders: true,
    legacyHeaders: false,

    statusCode: 429,

    message: {
      success: false,
      message,
      code: "AUTH_RATE_LIMIT_EXCEEDED",
    },

    ...(env.NODE_ENV === "production"
      ? { store: createRedisStore(prefix) }
      : {}),
  });
};

/**
 * Login:
 * Maximum 5 attempts per IP in 15 minutes.
 */
export const loginRateLimiter = createAuthLimiter({
  windowMs: FIFTEEN_MINUTES,
  limit: 5,
  prefix: "hookflow:auth:login:",
  message: "Too many login attempts. Please try again after 15 minutes.",
});

/**
 * Registration:
 * Maximum 5 attempts per IP in 1 hour.
 */
export const registerRateLimiter = createAuthLimiter({
  windowMs: ONE_HOUR,
  limit: 5,
  prefix: "hookflow:auth:register:",
  message: "Too many registration attempts. Please try again later.",
});

/**
 * Refresh:
 * Maximum 10 attempts per IP in 15 minutes.
 */
export const refreshRateLimiter = createAuthLimiter({
  windowMs: FIFTEEN_MINUTES,
  limit: 10,
  prefix: "hookflow:auth:refresh:",
  message: "Too many token refresh attempts. Please try again later.",
});
