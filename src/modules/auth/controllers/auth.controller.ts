
import type {
  Request,
  Response,
  NextFunction,
} from "express";

import { registerSchema } from "../dto/register.dto.js";
import { loginSchema } from "../dto/login.dto.js";
import { refreshTokenSchema } from "../dto/refresh-token.dto.js";

import { authService } from "../services/auth.services.js";

import {
  REFRESH_TOKEN_COOKIE,
  setRefreshTokenCookie,
  clearRefreshTokenCookie,
} from "../../../shared/utils/auth-cookie.util.js";

class AuthController {
  // REGISTER USER
  register = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const parsedData = registerSchema.safeParse(req.body);

      if (!parsedData.success) {
        res.status(400).json({
          success: false,
          message: "Validation failed",
          errors: parsedData.error.issues.map((issue) => ({
            field: issue.path.join("."),
            message: issue.message,
          })),
        });
        return;
      }

      const user = await authService.register(parsedData.data);

      res.status(201).json({
        success: true,
        message: "User registered successfully",
        data: { user },
      });
    } catch (error) {
      next(error);
    }
  };

  // LOGIN USER
  login = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const parsedData = loginSchema.safeParse(req.body);

      if (!parsedData.success) {
        res.status(400).json({
          success: false,
          message: "Validation failed",
          errors: parsedData.error.issues.map((issue) => ({
            field: issue.path.join("."),
            message: issue.message,
          })),
        });
        return;
      }

      const result = await authService.login(parsedData.data);

      const cookieMode =
        req.get("X-Auth-Transport") === "cookie";

      if (cookieMode) {
        setRefreshTokenCookie(
          res,
          result.tokens.refreshToken
        );
      }

      const responseTokens = cookieMode
        ? {
            accessToken: result.tokens.accessToken,
            tokenType: result.tokens.tokenType,
            expiresIn: result.tokens.expiresIn,
          }
        : result.tokens;

      res.status(200).json({
        success: true,
        message: "Login successful",
        data: {
          user: result.user,
          tokens: responseTokens,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // REFRESH ACCESS AND REFRESH TOKENS
  refresh = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const cookieToken =
        req.cookies?.[REFRESH_TOKEN_COOKIE] as string | undefined;

      const refreshToken =
        cookieToken || req.body?.refreshToken;

      const validation = refreshTokenSchema.safeParse({
        refreshToken,
      });

      if (!validation.success) {
        res.status(400).json({
          success: false,
          message: "Validation failed",
          errors: validation.error.issues.map((issue) => ({
            field: issue.path.join("."),
            message: issue.message,
          })),
        });
        return;
      }

      const tokens = await authService.refreshTokens(
        validation.data
      );

      // If the request used a cookie, rotate the cookie too.
      if (cookieToken) {
        setRefreshTokenCookie(res, tokens.refreshToken);
      }

      const responseTokens = cookieToken
        ? {
            accessToken: tokens.accessToken,
            tokenType: tokens.tokenType,
            expiresIn: tokens.expiresIn,
          }
        : tokens;

      res.status(200).json({
        success: true,
        message: "Tokens refreshed successfully",
        data: {
          tokens: responseTokens,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // LOGOUT CURRENT SESSION
  logout = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) {
        res.status(401).json({
          success: false,
          message: "Authentication required",
        });
        return;
      }

      await authService.logout(
        req.user.userId,
        req.user.sessionId
      );

      clearRefreshTokenCookie(res);

      res.status(200).json({
        success: true,
        message: "Logged out successfully",
      });
    } catch (error) {
      next(error);
    }
  };

  // LOGOUT FROM ALL DEVICES
  logoutAll = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) {
        res.status(401).json({
          success: false,
          message: "Authentication required",
        });
        return;
      }

      const result = await authService.logoutAll(
        req.user.userId
      );

      clearRefreshTokenCookie(res);

      res.status(200).json({
        success: true,
        message: "Logged out from all devices successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };
}

export const authController = new AuthController();