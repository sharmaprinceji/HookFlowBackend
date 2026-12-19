
import type { RequestHandler } from "express";

import { AppError } from "../../../shared/errors/app-errors.js";

import type { CreateApiKeyDTO } from "../dto/create-api-key.dto.js";

import { apiKeyService } from "../services/api-key.service.js";

const getUserId = (
  req: Parameters<RequestHandler>[0]
): string => {
  if (!req.user?.userId) {
    throw new AppError(
      "Authentication required",
      401,
      "UNAUTHORIZED"
    );
  }

  return req.user.userId;
};

const getApiKeyId = (
  req: Parameters<RequestHandler>[0]
): string => {
  const id = req.params.id;

  if (typeof id !== "string" || !id.trim()) {
    throw new AppError(
      "Invalid API key ID",
      400,
      "INVALID_API_KEY_ID"
    );
  }

  return id;
};

const parsePositiveInteger = (
  value: unknown,
  defaultValue: number
): number => {
  if (value === undefined) {
    return defaultValue;
  }

  if (
    typeof value !== "string" ||
    !/^\d+$/.test(value)
  ) {
    throw new AppError(
      "Invalid pagination parameters",
      400,
      "INVALID_PAGINATION"
    );
  }

  const parsed = Number(value);

  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    throw new AppError(
      "Invalid pagination parameters",
      400,
      "INVALID_PAGINATION"
    );
  }

  return parsed;
};

export const apiKeyController = {
  // POST /api/v1/api-keys
  createApiKey: (async (req, res) => {
    const userId = getUserId(req);

    const data = req.body as CreateApiKeyDTO;

    const result = await apiKeyService.createApiKey(
      userId,
      data
    );

    res.status(201).json({
      success: true,
      message: "API key created successfully",
      data: result,
    });
  }) satisfies RequestHandler,

  // GET /api/v1/api-keys
  getApiKeys: (async (req, res) => {
    const userId = getUserId(req);

    const page = parsePositiveInteger(req.query.page, 1);
    const limit = parsePositiveInteger(req.query.limit, 10);

    const result = await apiKeyService.getApiKeys(
      userId,
      page,
      limit
    );

    res.status(200).json({
      success: true,
      message: "API keys fetched successfully",
      ...result,
    });
  }) satisfies RequestHandler,

  // DELETE /api/v1/api-keys/:id
  revokeApiKey: (async (req, res) => {
    const userId = getUserId(req);
    const apiKeyId = getApiKeyId(req);

    const result = await apiKeyService.revokeApiKey(
      userId,
      apiKeyId
    );

    res.status(200).json({
      success: true,
      ...result,
    });
  }) satisfies RequestHandler,
};
