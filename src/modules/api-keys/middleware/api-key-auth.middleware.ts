
import type { RequestHandler } from "express";

import { AppError } from "../../../shared/errors/app-errors.js";
import { apiKeyService } from "../services/api-key.service.js";

export const authenticateApiKey: RequestHandler = async (
  req,
  _res,
  next
) => {
  const authorization = req.headers.authorization;

  if (!authorization) {
    throw new AppError(
      "API key is required",
      401,
      "API_KEY_REQUIRED"
    );
  }

  const parts = authorization.trim().split(/\s+/);

  if (
    parts.length !== 2 ||
    parts[0].toLowerCase() !== "bearer" ||
    !parts[1]
  ) {
    throw new AppError(
      "Invalid authorization format",
      401,
      "INVALID_AUTHORIZATION_FORMAT"
    );
  }

  const apiKey = parts[1];

  const authenticated = await apiKeyService.authenticateApiKey(
    apiKey
  );

  req.apiKeyAuth = {
    userId: authenticated.userId,
    apiKeyId: authenticated.apiKeyId,
  };

  next();
};
