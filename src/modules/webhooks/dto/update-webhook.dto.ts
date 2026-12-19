
import { z } from "zod";

import { createWebhookSchema } from "./create-webhook.dto.js";

export const updateWebhookSchema = createWebhookSchema
  .partial()
  .strict()
  .refine(
    (data) => Object.keys(data).length > 0,
    {
      message: "At least one field must be provided",
    }
  );

export type UpdateWebhookDTO = z.infer<
  typeof updateWebhookSchema
>;
