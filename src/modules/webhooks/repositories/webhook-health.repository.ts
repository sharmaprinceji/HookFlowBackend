
import { Types } from "mongoose";
import {
    DeliveryModel,
    DeliveryStatus,
} from "../../deliveries/models/delivery.model.js";
import { DeliveryAttemptModel } from "../../deliveries/models/delivery-attempt.model.js";

export class WebhookHealthRepository {
    async getWebhookHealth(
        webhookId: string,
        userId: string,
    ) {
        const webhookObjectId = new Types.ObjectId(webhookId);
        const userObjectId = new Types.ObjectId(userId);

        const [deliveryStats] = await DeliveryModel.aggregate([
            {
                $match: {
                    webhookId: webhookObjectId,
                    userId: userObjectId,
                },
            },
            {
                $group: {
                    _id: null,

                    totalDeliveries: { $sum: 1 },

                    successfulDeliveries: {
                        $sum: {
                            $cond: [
                                { $eq: ["$status", DeliveryStatus.SUCCEEDED] },
                                1,
                                0,
                            ],
                        },
                    },

                    failedDeliveries: {
                        $sum: {
                            $cond: [
                                { $eq: ["$status", DeliveryStatus.FAILED] },
                                1,
                                0,
                            ],
                        },
                    },

                    pendingDeliveries: {
                        $sum: {
                            $cond: [
                                {
                                    $in: [
                                        "$status",
                                        [
                                            DeliveryStatus.PENDING,
                                            DeliveryStatus.PROCESSING,
                                            DeliveryStatus.RETRYING,
                                        ],
                                    ],
                                },
                                1,
                                0,
                            ],
                        },
                    },

                    lastDeliveryAt: { $max: "$updatedAt" },

                    lastSuccessfulDeliveryAt: {
                        $max: {
                            $cond: [
                                { $eq: ["$status", DeliveryStatus.SUCCEEDED] },
                                "$deliveredAt",
                                null,
                            ],
                        },
                    },
                },
            },
        ]);

        const latestAttempts = await DeliveryAttemptModel.find({
            userId: userObjectId,
            deliveryId: {
                $in: await DeliveryModel.find({
                    webhookId: webhookObjectId,
                    userId: userObjectId,
                }).distinct("_id"),
            },
        })
            .sort({ attemptedAt: -1 })
            .limit(100)
            .select("responseStatusCode error attemptedAt")
            .lean();

        let consecutiveFailures = 0;

        for (const attempt of latestAttempts) {
            const successful =
                attempt.responseStatusCode !== undefined &&
                attempt.responseStatusCode >= 200 &&
                attempt.responseStatusCode < 300;

            if (successful) break;

            consecutiveFailures++;
        }

        const totalDeliveries = deliveryStats?.totalDeliveries ?? 0;
        const successfulDeliveries =
            deliveryStats?.successfulDeliveries ?? 0;
        const failedDeliveries = deliveryStats?.failedDeliveries ?? 0;

        const successRate =
            totalDeliveries > 0
                ? (successfulDeliveries / totalDeliveries) * 100
                : 0;

        let healthStatus: "HEALTHY" | "DEGRADED" | "UNHEALTHY" | "UNKNOWN";

        if (totalDeliveries === 0) {
            healthStatus = "UNKNOWN";
        } else if (successRate >= 95 && consecutiveFailures < 3) {
            healthStatus = "HEALTHY";
        } else if (successRate >= 70 && consecutiveFailures < 5) {
            healthStatus = "DEGRADED";
        } else {
            healthStatus = "UNHEALTHY";
        }

        return {
            totalDeliveries,
            successfulDeliveries,
            failedDeliveries,
            pendingDeliveries: deliveryStats?.pendingDeliveries ?? 0,
            successRate: Number(successRate.toFixed(2)),
            consecutiveFailures,
            lastDeliveryAt: deliveryStats?.lastDeliveryAt ?? null,
            lastSuccessfulDeliveryAt:
                deliveryStats?.lastSuccessfulDeliveryAt ?? null,
            healthStatus,
        };
    }
}

export const webhookHealthRepository =
    new WebhookHealthRepository();
