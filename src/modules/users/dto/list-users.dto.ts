
import { z } from "zod";
import { UserRole, UserStatus } from "../models/user.model.js";

export const listUsersSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),

  limit: z.coerce.number().int().min(1).max(100).default(10),

  search: z.string().trim().max(100).optional(),

  status: z.enum(UserStatus).optional(),

  role: z.enum(UserRole).optional(),
});

export type ListUsersDTO = z.infer<typeof listUsersSchema>;
