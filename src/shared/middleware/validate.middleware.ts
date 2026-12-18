
import type {
  Request,
  Response,
  NextFunction,
} from "express";

import type { ZodType } from "zod";

import { AppError } from "../errors/app-errors.js";

export const validate = (schema: ZodType) => {
  return (
    req: Request,
    _res: Response,
    next: NextFunction
  ): void => {
    const result = schema.safeParse(req.body);

    if (!result.success) {
      const errors = result.error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      }));

      const errorMessage = errors
        .map((error) => `${error.field}: ${error.message}`)
        .join(", ");

      next(
        new AppError(
          errorMessage || "Request validation failed",
          400,
          "VALIDATION_ERROR"
        )
      );

      return;
    }

    // Use parsed data so Zod transformations (such as trim)
    // are reflected in the controller.
    req.body = result.data;

    next();
  };
};
