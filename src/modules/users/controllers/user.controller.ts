
import type {
    Request,
    Response,
    NextFunction,
} from "express";

import { userService } from "../services/user.service.js";
import { updateProfileSchema } from "../dto/update-profile.dto.js";
import { AppError } from "../../../shared/errors/app-errors.js";
import { listUsersSchema } from "../dto/list-users.dto.js";
import { updateUserStatusSchema } from "../dto/update-user-status.dto.js";
import { changePasswordSchema } from "../dto/change-password.dto.js";
import { updateUserRoleSchema } from "../dto/update-user-role.dto.js";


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


    listUsers = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const parsed = listUsersSchema.safeParse(req.query);

            if (!parsed.success) {
                throw new AppError(
                    "Invalid user listing filters",
                    400,
                    "VALIDATION_ERROR"
                );
            }

            const result = await userService.listUsers(parsed.data);

            res.status(200).json({
                success: true,
                message: "Users retrieved successfully",
                data: result.users,
                pagination: result.pagination,
            });
        } catch (error) {
            next(error);
        }
    };


updateUserStatus = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
  const id = req.params.id;

if (typeof id !== "string" || !id.trim()) {
  throw new AppError(
    "Invalid user ID",
    400,
    "INVALID_USER_ID"
  );
}

    if (!id) {
      throw new AppError(
        "User ID is required",
        400,
        "INVALID_USER_ID"
      );
    }

    const parsed = updateUserStatusSchema.safeParse(req.body);

    if (!parsed.success) {
      throw new AppError(
        "Invalid user status",
        400,
        "VALIDATION_ERROR"
      );
    }

    const user = await userService.updateUserStatus(
      id,
      parsed.data
    );

    res.status(200).json({
      success: true,
      message: "User status updated successfully",
      data: user,
    });
  } catch (error) {
    next(error);
  }
};


changePassword = async (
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

    const parsed = changePasswordSchema.safeParse(req.body);

    if (!parsed.success) {
      throw new AppError(
        "Invalid password data",
        400,
        "VALIDATION_ERROR"
      );
    }

    await userService.changePassword(userId, parsed.data);

    res.status(200).json({
      success: true,
      message: "Password changed successfully. Please log in again.",
    });
  } catch (error) {
    next(error);
  }
};

deactivateMyAccount = async (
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

    await userService.deactivateMyAccount(userId);

    res.status(200).json({
      success: true,
      message: "Account deactivated successfully.",
    });
  } catch (error) {
    next(error);
  }
};


getUserById = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = req.params.id;

    if (typeof id !== "string" || !id.trim()) {
      throw new AppError(
        "Invalid user ID",
        400,
        "INVALID_USER_ID"
      );
    }

    const user = await userService.getUserById(id);

    res.status(200).json({
      success: true,
      message: "User retrieved successfully",
      data: user,
    });
  } catch (error) {
    next(error);
  }
};

deleteUser = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = req.params.id;
    const adminId = req.user?.userId;

    if (typeof id !== "string" || !id.trim()) {
      throw new AppError(
        "Invalid user ID",
        400,
        "INVALID_USER_ID"
      );
    }

    if (!adminId) {
      throw new AppError(
        "Authentication required",
        401,
        "UNAUTHORIZED"
      );
    }

    await userService.deleteUser(id, adminId);

    res.status(200).json({
      success: true,
      message: "User deleted successfully",
    });
  } catch (error) {
    next(error);
  }
};


updateUserRole = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const targetUserId = req.params.id;
    const adminId = req.user?.userId;

    if (
      typeof targetUserId !== "string" ||
      !targetUserId.trim()
    ) {
      throw new AppError(
        "Invalid user ID",
        400,
        "INVALID_USER_ID"
      );
    }

    if (!adminId) {
      throw new AppError(
        "Authentication required",
        401,
        "UNAUTHORIZED"
      );
    }

    const parsed = updateUserRoleSchema.safeParse(req.body);

    if (!parsed.success) {
      throw new AppError(
        "Invalid role data",
        400,
        "VALIDATION_ERROR"
      );
    }

    const user = await userService.updateUserRole(
      targetUserId,
      adminId,
      parsed.data
    );

    res.status(200).json({
      success: true,
      message: "User role updated successfully",
      data: user,
    });
  } catch (error) {
    next(error);
  }
};
    



}

export const userController = new UserController();
