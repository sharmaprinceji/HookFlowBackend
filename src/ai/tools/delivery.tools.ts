
import { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";

import { deliveryRepository } from
    "../../modules/deliveries/repositories/delivery.repository.js";

/**
 * Registers delivery-related MCP tools.
 *
 * userId is injected by the authenticated backend.
 * The AI model cannot choose or modify the userId.
 */
export function registerDeliveryTools(
    server: McpServer,
    userId: string,
): void {

    // Tool 1: Get failed deliveries
    server.registerTool(
        "get_failed_deliveries",
        {
            title: "Get Failed Deliveries",
            description:
                "Retrieve failed webhook deliveries belonging to the authenticated user. " +
                "Use this tool to investigate delivery failures and understand their status.",
            inputSchema: z.object({
                page: z.number().int().min(1).default(1),
                limit: z.number().int().min(1).max(100).default(10),
            }),
        },
        async ({ page, limit }) => {
            try {
                const result =
                    await deliveryRepository.findDeadLetters(
                        userId,
                        page,
                        limit,
                    );

                const deliveries = result.data.map((delivery) => ({
                    id: delivery._id.toString(),
                    status: delivery.status,
                    attempts: delivery.attempts,
                    maxAttempts: delivery.maxAttempts,
                    responseStatusCode:
                        delivery.responseStatusCode ?? null,
                    lastError: delivery.lastError ?? null,
                    createdAt: delivery.createdAt,
                    updatedAt: delivery.updatedAt,
                    failedAt: delivery.failedAt ?? null,
                }));

                return {
                    content: [
                        {
                            type: "text" as const,
                            text: JSON.stringify({
                                success: true,
                                message:
                                    "Failed deliveries retrieved successfully",
                                data: deliveries,
                                pagination: result.pagination,
                            }),
                        },
                    ],
                };
            } catch {
                return {
                    isError: true,
                    content: [
                        {
                            type: "text" as const,
                            text: "Unable to retrieve failed deliveries.",
                        },
                    ],
                };
            }
        },
    );

    // Tool 2: Get delivery metrics
    server.registerTool(
        "get_delivery_metrics",
        {
            title: "Get Delivery Metrics",
            description:
                "Retrieve delivery statistics belonging to the authenticated user. " +
                "Returns total deliveries, successful deliveries, failed deliveries, " +
                "pending deliveries, processing deliveries, retrying deliveries, " +
                "total attempts, and success rate. Use this tool for delivery " +
                "performance and reliability questions.",
            inputSchema: z.object({}),
        },
        async () => {
            try {
                const metrics =
                    await deliveryRepository.getDeliveryMetrics(userId);

                return {
                    content: [
                        {
                            type: "text" as const,
                            text: JSON.stringify({
                                success: true,
                                message:
                                    "Delivery metrics retrieved successfully",
                                data: metrics,
                            }),
                        },
                    ],
                };
            } catch {
                return {
                    isError: true,
                    content: [
                        {
                            type: "text" as const,
                            text: "Unable to retrieve delivery metrics.",
                        },
                    ],
                };
            }
        },
    );


    server.registerTool(
        "get_delivery_timeline",
        {
            title: "Get Delivery Timeline",
            description:
                "Retrieve the execution timeline of a specific webhook delivery, including its status, retry attempts, timestamps, HTTP response codes, and execution duration. Use this tool to investigate an individual delivery.",
            inputSchema: z.object({
                deliveryId: z
                    .string()
                    .regex(/^[a-fA-F0-9]{24}$/, "Invalid delivery ID"),
            }),
        },
        async ({ deliveryId }) => {
            try {
                const result =
                    await deliveryRepository.getDeliveryTimeline(
                        deliveryId,
                        userId,
                    );

                if (!result) {
                    return {
                        isError: true,
                        content: [
                            {
                                type: "text" as const,
                                text: "Delivery not found or access denied.",
                            },
                        ],
                    };
                }

                // Return only safe, relevant timeline fields.
                // Do not expose request URLs or response bodies to the AI.
                const response = {
                    success: true,
                    message: "Delivery timeline retrieved successfully",
                    data: {
                        delivery: result.delivery,
                        timeline: result.timeline.map((event) => ({
                            type: event.type,
                            timestamp: event.timestamp,
                            ...("attemptNumber" in event
                                ? {
                                    attemptNumber: event.attemptNumber,
                                    responseStatusCode:
                                        event.responseStatusCode ?? null,
                                    durationMs: event.durationMs,
                                }
                                : {}),
                        })),
                    },
                };

                return {
                    content: [
                        {
                            type: "text" as const,
                            text: JSON.stringify(response),
                        },
                    ],
                };
            } catch {
                return {
                    isError: true,
                    content: [
                        {
                            type: "text" as const,
                            text: "Unable to retrieve delivery timeline.",
                        },
                    ],
                };
            }
        },
    );

}
