import { userRepository } from "../../users/repositories/user.repository.js";
import { UserStatus } from "../../users/models/user.model.js";
import { sessionRepository } from "../repositories/session.repository.js";

import {
  hashPassword,
  comparePassword,
} from "../../../shared/utils/password.util.js";

import {
  generateAccessToken,
  generateRefreshToken,
} from "../../../shared/utils/jwt.util.js";

import {
  generateSessionId,
  hashRefreshToken,
} from "../../../shared/utils/token.util.js";

import { AppError } from "../../../shared/errors/app-errors.js";

import type { RegisterDTO } from "../dto/register.dto.js";
import type { LoginDTO } from "../dto/login.dto.js";

import { verifyRefreshToken } from "../../../shared/utils/jwt.util.js";
import type { RefreshTokenDTO } from "../dto/refresh-token.dto.js";

export interface RegisteredUser {
  id: string;
  name: string;
  email: string;
  status: string;
  emailVerified: boolean;
  createdAt: Date;
}

export interface LoginResponse {
  user: {
    id: string;
    name: string;
    email: string;
    status: string;
    emailVerified: boolean;
  };
  tokens: {
    accessToken: string;
    refreshToken: string;
    tokenType: "Bearer";
    expiresIn: number;
  };
}

class AuthService {
  async register(data: RegisterDTO): Promise<RegisteredUser> {
    const email = data.email.toLowerCase().trim();

    const existingUser = await userRepository.findByEmail(email);

    if (existingUser) {
      throw new AppError(
        "An account with this email already exists",
        409,
        "EMAIL_ALREADY_EXISTS"
      );
    }

    const passwordHash = await hashPassword(data.password);

    try {
      const user = await userRepository.createUser({
        name: data.name.trim(),
        email,
        passwordHash,
      });

      return {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        status: user.status,
        emailVerified: user.emailVerified,
        createdAt: user.createdAt,
      };
    } catch (error: unknown) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === 11000
      ) {
        throw new AppError(
          "An account with this email already exists",
          409,
          "EMAIL_ALREADY_EXISTS"
        );
      }

      throw error;
    }
  }

  async login(data: LoginDTO): Promise<LoginResponse> {
    const email = data.email.toLowerCase().trim();

    const user = await userRepository.findByEmailWithPassword(email);

    if (!user) {
      throw new AppError(
        "Invalid email or password",
        401,
        "INVALID_CREDENTIALS"
      );
    }

    if (user.status !== UserStatus.ACTIVE) {
      throw new AppError(
        "Your account is not active",
        403,
        "ACCOUNT_NOT_ACTIVE"
      );
    }

    const isPasswordValid = await comparePassword(
      data.password,
      user.passwordHash
    );

    if (!isPasswordValid) {
      throw new AppError(
        "Invalid email or password",
        401,
        "INVALID_CREDENTIALS"
      );
    }

    // Generate a unique MongoDB ObjectId for this login session.
    const sessionId = generateSessionId();

    const tokenPayload = {
      userId: user._id.toString(),
      email: user.email,
      sessionId,
    };

    const accessToken = generateAccessToken(tokenPayload);
    const refreshToken = generateRefreshToken(tokenPayload);

    // Store only the hash of the refresh token.
    const refreshTokenHash = hashRefreshToken(refreshToken);

    // Refresh token validity: 7 days.
    const expiresAt = new Date(
      Date.now() + 7 * 24 * 60 * 60 * 1000
    );

    await sessionRepository.create({
      sessionId,
      userId: user._id.toString(),
      refreshTokenHash,
      expiresAt,
    });

    return {
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        status: user.status,
        emailVerified: user.emailVerified,
      },
      tokens: {
        accessToken,
        refreshToken,
        tokenType: "Bearer",
        expiresIn: 900,
      },
    };
  }

  async refreshTokens(data: RefreshTokenDTO): Promise<LoginResponse["tokens"]> {
    let payload;

    // 1. Verify the refresh token signature and expiry.
    try {
      payload = verifyRefreshToken(data.refreshToken);
    } catch {
      throw new AppError(
        "Invalid or expired refresh token",
        401,
        "INVALID_REFRESH_TOKEN"
      );
    }

    // 2. Find the active MongoDB session.
    const session = await sessionRepository.findActiveById(
      payload.sessionId
    );

    if (!session) {
      throw new AppError(
        "Session is invalid, expired, or revoked",
        401,
        "SESSION_NOT_ACTIVE"
      );
    }

    // 3. Confirm that the session belongs to the token's user.
    if (session.userId.toString() !== payload.userId) {
      throw new AppError(
        "Invalid refresh token",
        401,
        "INVALID_REFRESH_TOKEN"
      );
    }

    // 4. Compare the supplied token's hash with the stored hash.
    const oldRefreshTokenHash = hashRefreshToken(data.refreshToken);

    if (oldRefreshTokenHash !== session.refreshTokenHash) {
      throw new AppError(
        "Refresh token has already been used or is invalid",
        401,
        "REFRESH_TOKEN_REUSED"
      );
    }

    // 5. Confirm that the user still exists and is active.
    const user = await userRepository.findById(payload.userId);

    if (!user || user.status !== UserStatus.ACTIVE) {
      throw new AppError(
        "User account is not active",
        403,
        "ACCOUNT_NOT_ACTIVE"
      );
    }

    // 6. Generate a new token pair for the same session.
    const tokenPayload = {
      userId: user._id.toString(),
      email: user.email,
      sessionId: payload.sessionId,
    };

    const accessToken = generateAccessToken(tokenPayload);
    const refreshToken = generateRefreshToken(tokenPayload);

    const newRefreshTokenHash = hashRefreshToken(refreshToken);

    const newExpiresAt = new Date(
      Date.now() + 7 * 24 * 60 * 60 * 1000
    );

    // 7. Atomically replace the old refresh token hash.
    const rotated = await sessionRepository.rotateRefreshToken(
      payload.sessionId,
      oldRefreshTokenHash,
      newRefreshTokenHash,
      newExpiresAt
    );

    if (!rotated) {
      throw new AppError(
        "Refresh token has already been used or is invalid",
        401,
        "REFRESH_TOKEN_REUSED"
      );
    }

    return {
      accessToken,
      refreshToken,
      tokenType: "Bearer",
      expiresIn: 900,
    };
  }

  async logout(data: RefreshTokenDTO): Promise<void> {
    let payload;

    // 1. Verify refresh token.
    try {
      payload = verifyRefreshToken(data.refreshToken);
    } catch {
      throw new AppError(
        "Invalid or expired refresh token",
        401,
        "INVALID_REFRESH_TOKEN"
      );
    }

    // 2. Find active session.
    const session = await sessionRepository.findActiveById(
      payload.sessionId
    );

    if (!session) {
      throw new AppError(
        "Session is invalid, expired, or already revoked",
        401,
        "SESSION_NOT_ACTIVE"
      );
    }

    // 3. Verify session ownership.
    if (session.userId.toString() !== payload.userId) {
      throw new AppError(
        "Invalid refresh token",
        401,
        "INVALID_REFRESH_TOKEN"
      );
    }

    // 4. Verify that this exact refresh token is current.
    const refreshTokenHash = hashRefreshToken(data.refreshToken);

    if (refreshTokenHash !== session.refreshTokenHash) {
      throw new AppError(
        "Invalid or already rotated refresh token",
        401,
        "INVALID_REFRESH_TOKEN"
      );
    }

    // 5. Revoke the session atomically.
    const revoked = await sessionRepository.revokeSession(
      payload.sessionId,
      refreshTokenHash
    );

    if (!revoked) {
      throw new AppError(
        "Session could not be revoked",
        401,
        "SESSION_NOT_ACTIVE"
      );
    }
  }
}

export const authService = new AuthService();