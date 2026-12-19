
import { z } from "zod";

const eventNameSchema = z
  .string()
  .trim()
  .min(3, "Event name is required")
  .max(150, "Event name cannot exceed 150 characters")
  .regex(
    /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/,
    "Invalid event name. Example: order.created"
  );

const idempotencyKeySchema = z
  .string()
  .trim()
  .min(8, "Idempotency key must contain at least 8 characters")
  .max(255, "Idempotency key cannot exceed 255 characters")
  .regex(
    /^[a-zA-Z0-9._:-]+$/,
    "Idempotency key contains invalid characters"
  );

const payloadSchema = z
  .record(z.string(), z.unknown())
  .refine(
    (payload) => Object.keys(payload).length > 0,
    "Payload cannot be empty"
  );

export const createEventSchema = z
  .object({
    event: eventNameSchema,
    payload: payloadSchema,
    idempotencyKey: idempotencyKeySchema,
  })
  .strict();

export type CreateEventDTO = z.infer<
  typeof createEventSchema
>;
