
import type {
  Request,
  Response,
  NextFunction,
} from "express";

import { AppError } from "../errors/app-errors.js";
import { UserRole } from "../../modules/users/models/user.model.js";

export const authorize = (...allowedRoles: UserRole[]) => {
  return (
    req: Request,
    _res: Response,
    next: NextFunction
  ): void => {
    if (!req.user) {
      next(
        new AppError(
          "Authentication required",
          401,
          "UNAUTHORIZED"
        )
      );
      return;
    }

    if (!allowedRoles.includes(req.user.role as UserRole)) {
      next(
        new AppError(
          "You do not have permission to perform this action",
          403,
          "FORBIDDEN"
        )
      );
      return;
    }

    next();
  };
};
