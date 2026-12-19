
import { z } from "zod";
import { UserStatus } from "../models/user.model.js";

export const updateUserStatusSchema = z
  .object({
    status: z.enum(UserStatus),
  })
  .strict();

export type UpdateUserStatusDTO = z.infer<
  typeof updateUserStatusSchema
>;
