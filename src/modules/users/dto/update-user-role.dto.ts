
import { z } from "zod";
import { UserRole } from "../models/user.model.js";

export const updateUserRoleSchema = z
  .object({
    role: z.enum(UserRole),
  })
  .strict();

export type UpdateUserRoleDTO = z.infer<
  typeof updateUserRoleSchema
>;
