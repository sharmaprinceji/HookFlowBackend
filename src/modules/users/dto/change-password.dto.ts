
import { z } from "zod";

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1),
    newPassword: z.string().min(8).max(128),
  })
  .strict()
  .refine(
    (data) => data.currentPassword !== data.newPassword,
    {
      message: "New password must be different",
      path: ["newPassword"],
    }
  );

export type ChangePasswordDTO = z.infer<
  typeof changePasswordSchema
>;

