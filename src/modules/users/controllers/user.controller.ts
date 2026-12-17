
import type {
  Request,
  Response,
  NextFunction,
} from "express";

import { userService } from "../services/user.service.js";
import { updateProfileSchema } from "../dto/update-profile.dto.js";
import { AppError } from "../../../shared/errors/app-errors.js";

class UserController {
  getMyProfile = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const userId = req.user?.userId;

      if (!userId) {
        throw new AppError(
          "Authentication required",
          401,
          "UNAUTHORIZED"
        );
      }

      const user = await userService.getMyProfile(userId);

      res.status(200).json({
        success: true,
        message: "Profile retrieved successfully",
        data: user,
      });
    } catch (error) {
      next(error);
    }
  };

  updateMyProfile = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const userId = req.user?.userId;

      if (!userId) {
        throw new AppError(
          "Authentication required",
          401,
          "UNAUTHORIZED"
        );
      }

      const parsed = updateProfileSchema.safeParse(req.body);

      if (!parsed.success) {
        throw new AppError(
          "Invalid profile data",
          400,
          "VALIDATION_ERROR"
        );
      }

      const user = await userService.updateMyProfile(
        userId,
        parsed.data
      );

      res.status(200).json({
        success: true,
        message: "Profile updated successfully",
        data: user,
      });
    } catch (error) {
      next(error);
    }
  };
}

export const userController = new UserController();
