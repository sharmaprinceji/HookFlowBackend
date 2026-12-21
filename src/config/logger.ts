
import pino from "pino";
import { env } from "./env.js";

const isProduction = env.NODE_ENV === "production";

export const logger = pino({
  level: isProduction ? "info" : "debug",

  base: {
    service: "hookflow-backend",
    environment: env.NODE_ENV,
  },

  timestamp: pino.stdTimeFunctions.isoTime,

  redact: {
    paths: [
      "password",
      "*.password",
      "accessToken",
      "refreshToken",
      "token",
      "authorization",
      "cookie",
      "headers.authorization",
      "headers.cookie",

      // HTTP request headers
      "req.headers.authorization",
      "req.headers.cookie",

      // HTTP response headers
      "res.headers.set-cookie",

      // Sensitive credentials
      "apiKey",
      "*.apiKey",
      "secret",
      "*.secret",
    ],
    censor: "[REDACTED]",
  },

  serializers: {
    err: pino.stdSerializers.err,
  },
});
