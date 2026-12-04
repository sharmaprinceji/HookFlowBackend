
import type {
  Request,
  Response,
  NextFunction,
} from "express";

import { registerSchema } from "../dto/register.dto.js";
import { loginSchema } from "../dto/login.dto.js";
import { authService } from "../services/auth.services.js";
import { refreshTokenSchema } from "../dto/refresh-token.dto.js";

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
    } catch (error: unknown) {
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

      res.status(200).json({
        success: true,
        message: "Login successful",
        data: result,
      });
    } catch (error: unknown) {
      next(error);
    }
  };
  
  //Refresh Token
  async refresh(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const validation = refreshTokenSchema.safeParse(req.body);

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

      const tokens = await authService.refreshTokens(validation.data);

      res.status(200).json({
        success: true,
        message: "Tokens refreshed successfully",
        data: { tokens },
      });
    } catch (error) {
      next(error);
    }
  }

  //LOGOUT 
  async logout(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const validation = refreshTokenSchema.safeParse(req.body);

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

      await authService.logout(validation.data);

      res.status(200).json({
        success: true,
        message: "Logged out successfully",
      });
    } catch (error) {
      next(error);
    }
  }
}

export const authController = new AuthController();
