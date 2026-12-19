
import { Queue } from "bullmq";
import { Redis } from "ioredis";

import { env } from "../../config/env.js";
import { logger } from "../../config/logger.js";

export const DELIVERY_QUEUE_NAME = "WEBHOOK_DELIVERY_QUEUE";

export interface DeliveryQueuePayload {
    deliveryId: string;
}

const deliveryQueueConnection = new Redis(env.REDIS_URL, {
    maxRetriesPerRequest: null,
    enableReadyCheck: true,
    connectTimeout: 10000,
    retryStrategy: (times: number) =>
        Math.min(times * 500, 5000),
});

deliveryQueueConnection.on("error", (error) => {
    logger.error(
        { error: error.message },
        "Delivery queue Redis connection error"
    );
});

export const deliveryQueue = new Queue<DeliveryQueuePayload>(
    DELIVERY_QUEUE_NAME,
    {
        connection: deliveryQueueConnection,
        defaultJobOptions: {
            attempts: 1,

            removeOnComplete: {
                age: 86400,
                count: 10000,
            },

            removeOnFail: {
                age: 86400,
                count: 10000,
            },
        },
    }
);

export async function closeDeliveryQueue(): Promise<void> {
    await deliveryQueue.close();
    await deliveryQueueConnection.quit();

    logger.info("Delivery queue closed");
}
