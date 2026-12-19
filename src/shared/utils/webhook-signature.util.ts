
import { createHmac } from "node:crypto";

export interface WebhookSignature {
  timestamp: string;
  signature: string;
}

export function generateWebhookSignature(
  rawBody: string,
  secret: string,
  timestamp: number = Math.floor(Date.now() / 1000),
): WebhookSignature {
  if (!rawBody) {
    throw new Error("Webhook request body cannot be empty");
  }

  if (!secret) {
    throw new Error("Webhook signing secret is required");
  }

  if (!Number.isSafeInteger(timestamp) || timestamp <= 0) {
    throw new Error("Invalid webhook timestamp");
  }

  const timestampString = String(timestamp);

  const signature = createHmac("sha256", secret)
    .update(`${timestampString}.${rawBody}`, "utf8")
    .digest("hex");

  return {
    timestamp: timestampString,
    signature: `sha256=${signature}`,
  };
}
