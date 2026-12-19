
import { z } from "zod";

const webhookUrlSchema = z
  .string()
  .trim()
  .url("Please provide a valid URL")
  .refine(
    (value) => {
      try {
        const url = new URL(value);

        return (
          ["http:", "https:"].includes(url.protocol) &&
          !url.username &&
          !url.password
        );
      } catch {
        return false;
      }
    },
    {
      message: "URL must use HTTP or HTTPS and cannot contain credentials",
    }
  );

const webhookEventsSchema = z
  .array(
    z
      .string()
      .trim()
      .regex(
        /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/,
        "Invalid event format. Example: order.created"
      )
  )
  .min(1, "At least one event is required")
  .max(50, "Maximum 50 events are allowed")
  .refine(
    (events) => new Set(events).size === events.length,
    "Duplicate events are not allowed"
  );

export const createWebhookSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Name must contain at least 2 characters")
      .max(100, "Name cannot exceed 100 characters"),

    url: webhookUrlSchema,

    description: z
      .string()
      .trim()
      .max(500, "Description cannot exceed 500 characters")
      .optional(),

    events: webhookEventsSchema,
  })
  .strict();

export type CreateWebhookDTO = z.infer<
  typeof createWebhookSchema
>;
