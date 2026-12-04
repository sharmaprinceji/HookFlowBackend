import type { Request, Response, NextFunction } from "express";

import { verifyAccessToken } from "../utils/jwt.util.js";
import { sessionRepository } from "../../modules/auth/repositories/session.repository.js";
import { userRepository } from "../../modules/users/repositories/user.repository.js";
import { UserStatus } from "../../modules/users/models/user.model.js";
import { AppError } from "../errors/app-errors.js";

export const authenticate = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    // 1. Extract Authorization header.
    const authorization = req.headers.authorization;

    if (!authorization || !authorization.startsWith("Bearer ")) {
      throw new AppError(
        "Access token is required",
        401,
        "UNAUTHORIZED"
      );
    }

    const accessToken = authorization.slice(7).trim();

    if (!accessToken) {
      throw new AppError(
        "Access token is required",
        401,
        "UNAUTHORIZED"
      );
    }

    // 2. Verify JWT signature and expiry.
    let payload;

    try {
      payload = verifyAccessToken(accessToken);
    } catch {
      throw new AppError(
        "Invalid or expired access token",
        401,
        "INVALID_ACCESS_TOKEN"
      );
    }

    // 3. Check whether the session is active.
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

    // 4. Verify session ownership.
    if (session.userId.toString() !== payload.userId) {
      throw new AppError(
        "Invalid authentication session",
        401,
        "INVALID_SESSION"
      );
    }

    // 5. Check current user status.
    const user = await userRepository.findById(payload.userId);

    if (!user || user.status !== UserStatus.ACTIVE) {
      throw new AppError(
        "User account is not active",
        403,
        "ACCOUNT_NOT_ACTIVE"
      );
    }

    // 6. Attach authenticated identity to Express request.
    req.user = {
      userId: user._id.toString(),
      email: user.email,
      sessionId: payload.sessionId,
    };

    next();
  } catch (error) {
    next(error);
  }
};