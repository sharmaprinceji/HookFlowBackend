
import type { RagDocument } from "../types/rag.types.js";

class DocumentLoader {
  loadDocuments(): RagDocument[] {
    return [
      {
        id: "hookflow-webhook-overview",
        title: "HookFlow Webhook Overview",
        type: "documentation",
        source: "hookflow/webhook-overview",
        tags: ["webhook", "overview", "delivery"],
        content: `
HookFlow is a webhook management and delivery automation platform.

It helps applications manage webhook endpoints, deliver webhook events,
monitor delivery attempts, and handle failed webhook deliveries.

HookFlow uses background queues and workers to process webhook deliveries.

Webhook delivery processing supports retry handling and delivery monitoring.
        `.trim(),
      },
      {
        id: "hookflow-retry-policy",
        title: "Webhook Retry Policy",
        type: "documentation",
        source: "hookflow/retry-policy",
        tags: ["webhook", "retry", "delivery"],
        content: `
HookFlow supports retry handling for failed webhook deliveries.

Failed delivery attempts can be retried according to the configured
retry policy.

Delivery attempts and their status can be inspected using HookFlow's
delivery monitoring capabilities.

The exact retry schedule and maximum retry count depend on the
configured application policy.
        `.trim(),
      },
      {
        id: "hookflow-troubleshooting-failed-delivery",
        title: "Troubleshooting Failed Webhook Deliveries",
        type: "troubleshooting",
        source: "hookflow/troubleshooting/failed-delivery",
        tags: ["webhook", "troubleshooting", "failed-delivery"],
        content: `
When a webhook delivery fails, inspect its delivery history and
available error information.

Check the HTTP response status, response body, and delivery timeline
when available.

Verify that the destination endpoint is reachable and configured
correctly.

Use delivery metrics and failed delivery information to investigate
recurring failures.

Do not assume the cause of a failure without checking the available
delivery information.
        `.trim(),
      },
    ];
  }
}

export const documentLoader = new DocumentLoader();
