
import { z } from "zod";

export const createApiKeySchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "API key name must contain at least 2 characters")
      .max(100, "API key name cannot exceed 100 characters"),

    expiresInDays: z
      .number()
      .int("Expiration must be an integer")
      .min(1, "Minimum expiration is 1 day")
      .max(3650, "Maximum expiration is 3650 days")
      .optional(),
  })
  .strict();

export type CreateApiKeyDTO = z.infer<
  typeof createApiKeySchema
>;
