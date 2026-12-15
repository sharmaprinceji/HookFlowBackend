import { Types } from "mongoose";
import {
    AuthSessionModel,
    type AuthSessionDocument,
} from "../models/session.model.js";

export interface CreateSessionInput {
    sessionId: string;
    userId: string;
    refreshTokenHash: string;
    expiresAt: Date;
}

class SessionRepository {
    async create(data: CreateSessionInput): Promise<AuthSessionDocument> {
        return AuthSessionModel.create({
            _id: new Types.ObjectId(data.sessionId),
            userId: new Types.ObjectId(data.userId),
            refreshTokenHash: data.refreshTokenHash,
            expiresAt: data.expiresAt,
        });
    }

    async findActiveById(sessionId: string): Promise<AuthSessionDocument | null> {
        if (!Types.ObjectId.isValid(sessionId)) return null;

        return AuthSessionModel.findOne({
            _id: sessionId,
            revokedAt: null,
            expiresAt: { $gt: new Date() },
        }).select("+refreshTokenHash");
    }

    async rotateRefreshToken(
        sessionId: string,
        oldRefreshTokenHash: string,
        newRefreshTokenHash: string,
        newExpiresAt: Date
    ): Promise<boolean> {
        const result = await AuthSessionModel.updateOne(
            {
                _id: sessionId,
                refreshTokenHash: oldRefreshTokenHash,
                revokedAt: null,
                expiresAt: { $gt: new Date() },
            },
            {
                $set: {
                    refreshTokenHash: newRefreshTokenHash,
                    expiresAt: newExpiresAt,
                },
            }
        );

        return result.modifiedCount === 1;
    }

    async revokeSession(
        sessionId: string,
        refreshTokenHash: string
    ): Promise<boolean> {
        if (!Types.ObjectId.isValid(sessionId)) return false;

        const result = await AuthSessionModel.updateOne(
            {
                _id: sessionId,
                refreshTokenHash,
                revokedAt: null,
                expiresAt: { $gt: new Date() },
            },
            {
                $set: {
                    revokedAt: new Date(),
                },
            }
        );

        return result.modifiedCount === 1;
    }


    async revokeAllUserSessions(userId: string): Promise<number> {
        if (!Types.ObjectId.isValid(userId)) {
            return 0;
        }

        const result = await AuthSessionModel.updateMany(
            {
                userId: new Types.ObjectId(userId),
                revokedAt: null,
                expiresAt: { $gt: new Date() },
            },
            {
                $set: {
                    revokedAt: new Date(),
                },
            }
        );

        return result.modifiedCount;
    }



    async revokeSessionById(
        sessionId: string,
        userId: string
    ): Promise<boolean> {
        if (
            !Types.ObjectId.isValid(sessionId) ||
            !Types.ObjectId.isValid(userId)
        ) {
            return false;
        }

        const result = await AuthSessionModel.updateOne(
            {
                _id: sessionId,
                userId: new Types.ObjectId(userId),
                revokedAt: null,
                expiresAt: { $gt: new Date() },
            },
            {
                $set: {
                    revokedAt: new Date(),
                },
            }
        );

        return result.modifiedCount === 1;
    }


    async deleteExpiredSessions(): Promise<number> {
        const result = await AuthSessionModel.deleteMany({
            expiresAt: { $lte: new Date() },
        });

        return result.deletedCount ?? 0;
    }


}

export const sessionRepository = new SessionRepository();