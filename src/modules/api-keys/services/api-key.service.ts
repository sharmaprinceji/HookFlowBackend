
import { createHash, randomBytes } from "node:crypto";
import { Types } from "mongoose";

import { AppError } from "../../../shared/errors/app-errors.js";

import {
  ApiKeyStatus,
  type ApiKeyDocument,
} from "../models/api-key.model.js";

import { apiKeyRepository } from "../repositories/api-key.repository.js";

import { UserModel, UserStatus } from "../../users/models/user.model.js";

interface CreateApiKeyInput {
  name: string;
  expiresInDays?: number;
}

interface ApiKeyResponse {
  id: string;
  name: string;
  keyPrefix: string;
  status: ApiKeyStatus;
  lastUsedAt: Date | null;
  expiresAt: Date | null;
  createdAt: Date;
}

const toApiKeyResponse = (
  apiKey: ApiKeyDocument
): ApiKeyResponse => ({
  id: apiKey._id.toString(),
  name: apiKey.name,
  keyPrefix: apiKey.keyPrefix,
  status: apiKey.status,
  lastUsedAt: apiKey.lastUsedAt,
  expiresAt: apiKey.expiresAt,
  createdAt: apiKey.createdAt,
});

export class ApiKeyService {
  private validateUserId(userId: string): void {
    if (!Types.ObjectId.isValid(userId)) {
      throw new AppError(
        "Invalid user ID",
        400,
        "INVALID_USER_ID"
      );
    }
  }

  private hashApiKey(apiKey: string): string {
    return createHash("sha256")
      .update(apiKey)
      .digest("hex");
  }

  private generateApiKey(): {
    apiKey: string;
    keyPrefix: string;
  } {
    const prefix = randomBytes(6).toString("hex");
    const secret = randomBytes(32).toString("hex");

    return {
      apiKey: `hf_live_${prefix}_${secret}`,
      keyPrefix: prefix,
    };
  }

  async createApiKey(
    userId: string,
    data: CreateApiKeyInput
  ) {
    this.validateUserId(userId);

    if (
      data.expiresInDays !== undefined &&
      (
        !Number.isInteger(data.expiresInDays) ||
        data.expiresInDays < 1 ||
        data.expiresInDays > 3650
      )
    ) {
      throw new AppError(
        "Expiration must be between 1 and 3650 days",
        400,
        "INVALID_EXPIRATION"
      );
    }

    if (
      typeof data.name !== "string" ||
      data.name.trim().length < 2 ||
      data.name.trim().length > 100
    ) {
      throw new AppError(
        "API key name must be between 2 and 100 characters",
        400,
        "INVALID_API_KEY_NAME"
      );
    }

    const { apiKey, keyPrefix } = this.generateApiKey();

    const keyHash = this.hashApiKey(apiKey);

    const expiresAt =
      data.expiresInDays !== undefined
        ? new Date(
          Date.now() +
          data.expiresInDays * 24 * 60 * 60 * 1000
        )
        : null;

    const savedApiKey = await apiKeyRepository.create({
      userId: new Types.ObjectId(userId),
      name: data.name,
      keyPrefix,
      keyHash,
      status: ApiKeyStatus.ACTIVE,
      lastUsedAt: null,
      expiresAt,
    });

    return {
      apiKey: toApiKeyResponse(savedApiKey),
      secret: apiKey,
    };
  }

  async getApiKeys(
    userId: string,
    page = 1,
    limit = 10
  ) {
    this.validateUserId(userId);

    if (
      !Number.isInteger(page) ||
      !Number.isInteger(limit) ||
      page < 1 ||
      limit < 1 ||
      limit > 100
    ) {
      throw new AppError(
        "Invalid pagination parameters",
        400,
        "INVALID_PAGINATION"
      );
    }

    const result = await apiKeyRepository.findAllByUser(
      userId,
      page,
      limit
    );

    return {
      data: result.data.map(toApiKeyResponse),
      pagination: result.pagination,
    };
  }

  async revokeApiKey(
    userId: string,
    apiKeyId: string
  ) {
    this.validateUserId(userId);

    const revoked = await apiKeyRepository.revoke(
      apiKeyId,
      userId
    );

    if (!revoked) {
      throw new AppError(
        "API key not found or already revoked",
        404,
        "API_KEY_NOT_FOUND"
      );
    }

    return {
      message: "API key revoked successfully",
    };
  }

  async authenticateApiKey(apiKey: string) {
    if (
      typeof apiKey !== "string" ||
      !/^hf_live_[a-f0-9]{12}_[a-f0-9]{64}$/.test(apiKey)
    ) {
      throw new AppError(
        "Invalid API key",
        401,
        "INVALID_API_KEY"
      );
    }

    const keyHash = this.hashApiKey(apiKey);

    const storedKey = await apiKeyRepository.findByHash(
      keyHash
    );

    if (
      !storedKey ||
      storedKey.status !== ApiKeyStatus.ACTIVE
    ) {
      throw new AppError(
        "Invalid or revoked API key",
        401,
        "INVALID_API_KEY"
      );
    }

    if (
      storedKey.expiresAt &&
      storedKey.expiresAt.getTime() <= Date.now()
    ) {
      throw new AppError(
        "API key has expired",
        401,
        "API_KEY_EXPIRED"
      );
    }

    // Verify that the owner still exists and is active.
    const user = await UserModel.findById(
      storedKey.userId
    )
      .select("_id status")
      .exec();

    if (!user || user.status !== UserStatus.ACTIVE) {
      throw new AppError(
        "API key owner is inactive",
        401,
        "API_KEY_OWNER_INACTIVE"
      );
    }

    await apiKeyRepository.updateLastUsed(
      storedKey._id.toString()
    );

    return {
      userId: storedKey.userId.toString(),
      apiKeyId: storedKey._id.toString(),
    };
  }
}

export const apiKeyService = new ApiKeyService();
