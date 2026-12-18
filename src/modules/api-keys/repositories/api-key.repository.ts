
import { Types } from "mongoose";

import {
    ApiKeyModel,
    ApiKeyStatus,
    type ApiKeyDocument,
    type IApiKey,
} from "../models/api-key.model.js";

export class ApiKeyRepository {
    async create(
        data: Partial<IApiKey>
    ): Promise<ApiKeyDocument> {
        return ApiKeyModel.create(data);
    }

    async findById(
        id: string,
        userId: string
    ): Promise<ApiKeyDocument | null> {
        if (
            !Types.ObjectId.isValid(id) ||
            !Types.ObjectId.isValid(userId)
        ) {
            return null;
        }

        return ApiKeyModel.findOne({
            _id: new Types.ObjectId(id),
            userId: new Types.ObjectId(userId),
        }).exec();
    }

    async findByHash(
        keyHash: string
    ): Promise<ApiKeyDocument | null> {
        return ApiKeyModel.findOne({
            keyHash,
        })
            .select("+keyHash")
            .exec();
    }

    async findAllByUser(
        userId: string,
        page: number,
        limit: number
    ) {
        const filter = {
            userId: new Types.ObjectId(userId),
        };

        const skip = (page - 1) * limit;

        const [data, total] = await Promise.all([
            ApiKeyModel.find(filter)
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .exec(),

            ApiKeyModel.countDocuments(filter).exec(),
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

    async updateLastUsed(
        id: string
    ): Promise<void> {
        await ApiKeyModel.updateOne(
            { _id: new Types.ObjectId(id) },
            { $set: { lastUsedAt: new Date() } }
        ).exec();
    }


    async revoke(
        id: string,
        userId: string
    ): Promise<boolean> {
        if (
            !Types.ObjectId.isValid(id) ||
            !Types.ObjectId.isValid(userId)
        ) {
            return false;
        }

        const result = await ApiKeyModel.updateOne(
            {
                _id: new Types.ObjectId(id),
                userId: new Types.ObjectId(userId),
                status: ApiKeyStatus.ACTIVE,
            },
            {
                $set: {
                    status: ApiKeyStatus.REVOKED,
                },
            }
        ).exec();

        return result.modifiedCount === 1;
    }

}

export const apiKeyRepository = new ApiKeyRepository();
