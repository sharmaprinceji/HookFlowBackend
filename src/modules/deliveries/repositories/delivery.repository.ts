
import { Types } from "mongoose";

import {
    DeliveryModel,
    DeliveryStatus,
    type DeliveryDocument,
} from "../models/delivery.model.js";
import { randomUUID } from "node:crypto";
import { DeliveryAttemptModel } from "./../models/delivery-attempt.model.js";

interface CreateDeliveryInput {
    userId: string;
    eventId: string;
    webhookId: string;
    maxAttempts?: number;
}

export class DeliveryRepository {
    /**
     * Create one delivery per event/webhook pair.
     * Repeated event consumption will not create duplicates.
     */
    async createIfNotExists(
        data: CreateDeliveryInput
    ): Promise<DeliveryDocument> {
        const { userId, eventId, webhookId, maxAttempts = 10 } = data;

        if (
            !Types.ObjectId.isValid(userId) ||
            !Types.ObjectId.isValid(eventId) ||
            !Types.ObjectId.isValid(webhookId)
        ) {
            throw new Error("Invalid delivery identifiers");
        }

        const delivery = await DeliveryModel.findOneAndUpdate(
            {
                eventId: new Types.ObjectId(eventId),
                webhookId: new Types.ObjectId(webhookId),
            },
            {
                $setOnInsert: {
                    userId: new Types.ObjectId(userId),
                    eventId: new Types.ObjectId(eventId),
                    webhookId: new Types.ObjectId(webhookId),
                    status: DeliveryStatus.PENDING,
                    attempts: 0,
                    maxAttempts,
                    nextAttemptAt: new Date(),
                },
            },
            {
                upsert: true,
                returnDocument: "after",
                runValidators: true,
                setDefaultsOnInsert: true,
            }
        ).exec();

        if (!delivery) {
            throw new Error("Failed to create delivery record");
        }

        return delivery;
    }

    /**
     * Find a delivery belonging to a user.
     */
    async findById(
        deliveryId: string,
        userId: string
    ): Promise<DeliveryDocument | null> {
        if (
            !Types.ObjectId.isValid(deliveryId) ||
            !Types.ObjectId.isValid(userId)
        ) {
            return null;
        }

        return DeliveryModel.findOne({
            _id: new Types.ObjectId(deliveryId),
            userId: new Types.ObjectId(userId),
        }).exec();
    }

    /**
     * Get delivery history for a user.
     */
    async findAllByUser(
        userId: string,
        page: number,
        limit: number
    ) {
        if (!Types.ObjectId.isValid(userId)) {
            return {
                data: [],
                pagination: {
                    page,
                    limit,
                    total: 0,
                    totalPages: 0,
                },
            };
        }

        const filter = {
            userId: new Types.ObjectId(userId),
        };

        const skip = (page - 1) * limit;

        const [data, total] = await Promise.all([
            DeliveryModel.find(filter)
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .exec(),

            DeliveryModel.countDocuments(filter).exec(),
        ]);

        return {
            data,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit),
            },
        };
    }

    /**
     * Atomically claim the next eligible delivery.
     */
    async claimNext(
        staleBefore: Date
    ): Promise<DeliveryDocument | null> {
        const now = new Date();

        const lockToken = randomUUID();

        return DeliveryModel.findOneAndUpdate(
            {
                $expr: {
                    $lt: ["$attempts", "$maxAttempts"],
                },
                $or: [
                    {
                        status: {
                            $in: [
                                DeliveryStatus.PENDING,
                                DeliveryStatus.RETRYING,
                            ],
                        },
                        nextAttemptAt: { $lte: now },
                    },
                    {
                        status: DeliveryStatus.PROCESSING,
                        lockedAt: { $lt: staleBefore },
                    },
                ],
            },
            {
                $set: {
                    status: DeliveryStatus.PROCESSING,
                    lockedAt: now,
                    lockToken,
                    lastAttemptAt: now,
                },
                $inc: {
                    attempts: 1,
                },
            },
            {
                sort: { nextAttemptAt: 1, createdAt: 1 },
                returnDocument: "after",
                runValidators: true,
            }
        )
            .select("+lockToken")
            .exec();
    }

    /**
     * Mark a delivery as successfully completed.
     */
    async markSucceeded(
        deliveryId: string,
        lockToken: string,
        responseStatusCode: number
    ): Promise<boolean> {
        if (!Types.ObjectId.isValid(deliveryId)) {
            return false;
        }

        const result = await DeliveryModel.updateOne(
            {
                _id: new Types.ObjectId(deliveryId),
                status: DeliveryStatus.PROCESSING,
                lockToken,
            },
            {
                $set: {
                    status: DeliveryStatus.SUCCEEDED,
                    deliveredAt: new Date(),
                    responseStatusCode,
                },
                $unset: {
                    lockedAt: 1,
                    lockToken: 1,
                    lastError: 1,
                },
            }
        ).exec();

        return result.modifiedCount === 1;
    }

    /**
     * Schedule a failed delivery for retry.
     */
    async scheduleRetry(
        deliveryId: string,
        lockToken: string,
        nextAttemptAt: Date,
        error: string
    ): Promise<boolean> {
        if (!Types.ObjectId.isValid(deliveryId)) {
            return false;
        }

        const result = await DeliveryModel.updateOne(
            {
                _id: new Types.ObjectId(deliveryId),
                status: DeliveryStatus.PROCESSING,
                lockToken,
            },
            {
                $set: {
                    status: DeliveryStatus.RETRYING,
                    nextAttemptAt,
                    lastError: error.slice(0, 1000),
                },
                $unset: {
                    lockedAt: 1,
                    lockToken: 1,
                },
            }
        ).exec();

        return result.modifiedCount === 1;
    }

    /**
     * Permanently fail a delivery.
     */

    async markFailed(
        deliveryId: string,
        lockToken: string,
        error: string,
    ): Promise<boolean> {
        if (!Types.ObjectId.isValid(deliveryId)) {
            return false;
        }

        const result = await DeliveryModel.updateOne(
            {
                _id: new Types.ObjectId(deliveryId),
                status: DeliveryStatus.PROCESSING,
                lockToken,
            },
            {
                $set: {
                    status: DeliveryStatus.FAILED,
                    failedAt: new Date(),
                    lastError: error.slice(0, 1000),
                },
                $unset: {
                    lockedAt: 1,
                    lockToken: 1,
                },
            },
        ).exec();

        return result.modifiedCount === 1;
    }


    /**
   * Atomically claim a specific delivery by ID.
   * Used by the BullMQ delivery worker.
   */
    async claimById(
        deliveryId: string
    ): Promise<DeliveryDocument | null> {
        if (!Types.ObjectId.isValid(deliveryId)) {
            return null;
        }

        const now = new Date();
        const lockToken = randomUUID();

        return DeliveryModel.findOneAndUpdate(
            {
                _id: new Types.ObjectId(deliveryId),
                $expr: {
                    $lt: ["$attempts", "$maxAttempts"],
                },
                status: {
                    $in: [
                        DeliveryStatus.PENDING,
                        DeliveryStatus.RETRYING,
                    ],
                },
                nextAttemptAt: { $lte: now },
            },
            {
                $set: {
                    status: DeliveryStatus.PROCESSING,
                    lockedAt: now,
                    lockToken,
                    lastAttemptAt: now,
                },
                $inc: {
                    attempts: 1,
                },
            },
            {
                returnDocument: "after",
                runValidators: true,
            }
        )
            .select("+lockToken")
            .exec();
    }

    async findRetryable(
        limit = 100,
    ): Promise<DeliveryDocument[]> {
        return DeliveryModel.find({
            status: DeliveryStatus.RETRYING,
            nextAttemptAt: { $lte: new Date() },
            $expr: {
                $lt: ["$attempts", "$maxAttempts"],
            },
        })
            .sort({ nextAttemptAt: 1, createdAt: 1 })
            .limit(limit)
            .exec();
    }


    /**
     * Recover deliveries whose workers crashed or stopped processing.
     *
     * Expired PROCESSING deliveries are moved to RETRYING,
     * unless their maximum attempts have been exhausted.
     */


    async recoverStaleProcessing(
        staleBefore: Date,
        limit = 100,
    ): Promise<{
        recovered: number;
        failed: number;
        succeeded: number;
    }> {
        if (
            !(staleBefore instanceof Date) ||
            Number.isNaN(staleBefore.getTime()) ||
            !Number.isInteger(limit) ||
            limit < 1 ||
            limit > 500
        ) {
            throw new Error("Invalid stale delivery recovery parameters");
        }

        const staleDeliveries = await DeliveryModel.find({
            status: DeliveryStatus.PROCESSING,
            lockedAt: { $lt: staleBefore },
        })
            .select("+lockToken")
            .sort({ lockedAt: 1 })
            .limit(limit)
            .exec();

        let recovered = 0;
        let failed = 0;
        let succeeded = 0;

        for (const delivery of staleDeliveries) {
            const lockCondition = delivery.lockToken
                ? { lockToken: delivery.lockToken }
                : {
                    $or: [
                        { lockToken: { $exists: false } },
                        { lockToken: null },
                        { lockToken: "" },
                    ],
                };

            // Check whether this exact processing attempt already received 2xx.
            const latestAttempt = await DeliveryAttemptModel.findOne({
                deliveryId: delivery._id,
                userId: delivery.userId,
            })
                .sort({ attemptNumber: -1 })
                .select("attemptNumber responseStatusCode")
                .lean()
                .exec();

            const latestAttemptSucceeded =
                latestAttempt !== null &&
                latestAttempt.attemptNumber === delivery.attempts &&
                latestAttempt.responseStatusCode !== undefined &&
                latestAttempt.responseStatusCode >= 200 &&
                latestAttempt.responseStatusCode < 300;

            // Reconcile successful HTTP delivery instead of sending it again.
            if (latestAttemptSucceeded) {
                const result = await DeliveryModel.updateOne(
                    {
                        _id: delivery._id,
                        status: DeliveryStatus.PROCESSING,
                        lockedAt: { $lt: staleBefore },
                        ...lockCondition,
                    },
                    {
                        $set: {
                            status: DeliveryStatus.SUCCEEDED,
                            responseStatusCode:
                                latestAttempt.responseStatusCode,
                            deliveredAt: new Date(),
                            lastError: null,
                        },
                        $unset: {
                            lockedAt: 1,
                            lockToken: 1,
                        },
                    },
                ).exec();

                if (result.modifiedCount === 1) {
                    succeeded++;
                }

                continue;
            }

            const exhausted =
                delivery.attempts >= delivery.maxAttempts;

            const update = exhausted
                ? {
                    $set: {
                        status: DeliveryStatus.FAILED,
                        failedAt: new Date(),
                        lastError:
                            "Processing lock expired and maximum attempts exhausted",
                    },
                    $unset: {
                        lockedAt: 1,
                        lockToken: 1,
                    },
                }
                : {
                    $set: {
                        status: DeliveryStatus.RETRYING,
                        nextAttemptAt: new Date(),
                        lastError:
                            "Processing lock expired; delivery recovered",
                    },
                    $unset: {
                        lockedAt: 1,
                        lockToken: 1,
                    },
                };

            const result = await DeliveryModel.updateOne(
                {
                    _id: delivery._id,
                    status: DeliveryStatus.PROCESSING,
                    lockedAt: { $lt: staleBefore },
                    ...lockCondition,
                },
                update,
            ).exec();

            if (result.modifiedCount === 1) {
                if (exhausted) {
                    failed++;
                } else {
                    recovered++;
                }
            }
        }

        return {
            recovered,
            failed,
            succeeded,
        };
    }


    async findDeadLetters(
        userId: string,
        page = 1,
        limit = 20,
    ) {
        if (
            !Types.ObjectId.isValid(userId) ||
            !Number.isInteger(page) ||
            page < 1 ||
            !Number.isInteger(limit) ||
            limit < 1 ||
            limit > 100
        ) {
            throw new Error("Invalid dead-letter query parameters");
        }

        const filter = {
            userId: new Types.ObjectId(userId),
            status: DeliveryStatus.FAILED,
        };

        const skip = (page - 1) * limit;

        const [data, total] = await Promise.all([
            DeliveryModel.find(filter)
                .sort({ failedAt: -1, createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .exec(),

            DeliveryModel.countDocuments(filter).exec(),
        ]);

        return {
            data,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit),
            },
        };
    }

    async findDeadLetterById(
        deliveryId: string,
        userId: string,
    ): Promise<DeliveryDocument | null> {
        if (
            !Types.ObjectId.isValid(deliveryId) ||
            !Types.ObjectId.isValid(userId)
        ) {
            return null;
        }

        return DeliveryModel.findOne({
            _id: new Types.ObjectId(deliveryId),
            userId: new Types.ObjectId(userId),
            status: DeliveryStatus.FAILED,
        }).exec();
    }


//replay queue
    async replayDeadLetter(
        deliveryId: string,
        userId: string,
        maxReplays = 5
    ): Promise<DeliveryDocument | null> {
        const now = new Date();

        const replayedDelivery = await DeliveryModel.findOneAndUpdate(
            {
                _id: new Types.ObjectId(deliveryId),
                userId: new Types.ObjectId(userId),
                status: DeliveryStatus.FAILED,

                // Support both new and older delivery documents.
                $or: [
                    { replayCount: { $lt: maxReplays } },
                    { replayCount: { $exists: false } },
                ],
            },
            [
                {
                    $set: {
                        status: DeliveryStatus.RETRYING,
                        nextAttemptAt: now,
                        lastReplayedAt: now,

                        replayCount: {
                            $add: [
                                { $ifNull: ["$replayCount", 0] },
                                1,
                            ],
                        },

                        maxAttempts: {
                            $add: [
                                "$maxAttempts",
                                "$maxAttempts",
                            ],
                        },
                    },
                },
                {
                    $unset: "failedAt",
                },
            ],
            {
                returnDocument: "after",
                updatePipeline: true,
            }
        );

        return replayedDelivery;
    }


    //get delivery matrix
    async getDeliveryMetrics(userId: string) {
        const userObjectId = new Types.ObjectId(userId);

        const result = await DeliveryModel.aggregate([
            {
                $match: {
                    userId: userObjectId,
                },
            },
            {
                $group: {
                    _id: null,

                    totalDeliveries: { $sum: 1 },

                    succeeded: {
                        $sum: {
                            $cond: [
                                { $eq: ["$status", DeliveryStatus.SUCCEEDED] },
                                1,
                                0,
                            ],
                        },
                    },

                    failed: {
                        $sum: {
                            $cond: [
                                { $eq: ["$status", DeliveryStatus.FAILED] },
                                1,
                                0,
                            ],
                        },
                    },

                    pending: {
                        $sum: {
                            $cond: [
                                { $eq: ["$status", DeliveryStatus.PENDING] },
                                1,
                                0,
                            ],
                        },
                    },

                    processing: {
                        $sum: {
                            $cond: [
                                { $eq: ["$status", DeliveryStatus.PROCESSING] },
                                1,
                                0,
                            ],
                        },
                    },

                    retrying: {
                        $sum: {
                            $cond: [
                                { $eq: ["$status", DeliveryStatus.RETRYING] },
                                1,
                                0,
                            ],
                        },
                    },

                    totalAttempts: {
                        $sum: "$attempts",
                    },
                },
            },
            {
                $project: {
                    _id: 0,
                    totalDeliveries: 1,
                    succeeded: 1,
                    failed: 1,
                    pending: 1,
                    processing: 1,
                    retrying: 1,
                    totalAttempts: 1,

                    successRate: {
                        $cond: [
                            { $gt: ["$totalDeliveries", 0] },
                            {
                                $multiply: [
                                    {
                                        $divide: [
                                            "$succeeded",
                                            "$totalDeliveries",
                                        ],
                                    },
                                    100,
                                ],
                            },
                            0,
                        ],
                    },
                },
            },
        ]);

        return result[0] ?? {
            totalDeliveries: 0,
            succeeded: 0,
            failed: 0,
            pending: 0,
            processing: 0,
            retrying: 0,
            totalAttempts: 0,
            successRate: 0,
        };
    }


async getDeliveryTimeline(
    deliveryId: string,
    userId: string
) {
    const userObjectId = new Types.ObjectId(userId);
    const deliveryObjectId = new Types.ObjectId(deliveryId);

    // Verify delivery ownership.
    const delivery = await DeliveryModel.findOne({
        _id: deliveryObjectId,
        userId: userObjectId,
    }).lean();

    if (!delivery) {
        return null;
    }

    // Fetch all delivery attempts.
    const attempts = await DeliveryAttemptModel.find({
        deliveryId: deliveryObjectId,
        userId: userObjectId,
    })
        .sort({ attemptNumber: 1 })
        .lean();

    return {
        delivery: {
            id: delivery._id,
            status: delivery.status,
            attempts: delivery.attempts,
            maxAttempts: delivery.maxAttempts,
            replayCount: delivery.replayCount ?? 0,
            createdAt: delivery.createdAt,
            updatedAt: delivery.updatedAt,
            deliveredAt: delivery.deliveredAt,
            failedAt: delivery.failedAt,
            lastError: delivery.lastError,
        },
        timeline: [
            {
                type: "DELIVERY_CREATED",
                timestamp: delivery.createdAt,
            },
            ...attempts.map((attempt) => ({
                type: "DELIVERY_ATTEMPT",
                timestamp: attempt.attemptedAt,
                attemptNumber: attempt.attemptNumber,
                requestUrl: attempt.requestUrl,
                responseStatusCode: attempt.responseStatusCode,
                responseBody: attempt.responseBody,
                durationMs: attempt.durationMs,
            })),
        ],
    };
}






}

export const deliveryRepository = new DeliveryRepository();
