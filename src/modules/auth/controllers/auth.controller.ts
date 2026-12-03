
import type {
  Request,
  Response,
  NextFunction,
} from "express";

import { registerSchema } from "../../users/dto/register.dto";
import { authService } from "../services/auth.services";

class AuthController {
  register = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      // 1. Validate incoming request.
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

      // 2. Call business logic.
      const user = await authService.register(parsedData.data);

      // 3. Send response.
      res.status(201).json({
        success: true,
        message: "User registered successfully",
        data: {
          user,
        },
      });
    } catch (error: unknown) {
      next(error);
    }
  };
}

export const authController = new AuthController();
