
import { Types } from "mongoose";

import {
    Conversation,
    IConversationMessage,
} from "../models/conversation.model.js";

class ConversationRepository {
    /**
     * Create a new conversation for an authenticated user.
     */
    async create(
        userId: string,
        title = "New Conversation",
    ) {
        return Conversation.create({
            userId: new Types.ObjectId(userId),
            title,
            messages: [],
        });
    }

    /**
     * Find a conversation belonging to a specific user.
     */
    async findByIdForUser(
        conversationId: string,
        userId: string,
    ) {
        if (
            !Types.ObjectId.isValid(conversationId) ||
            !Types.ObjectId.isValid(userId)
        ) {
            return null;
        }

        return Conversation.findOne({
            _id: new Types.ObjectId(conversationId),
            userId: new Types.ObjectId(userId),
        });
    }

    /**
     * Retrieve recent conversations for a user.
     */
    async findAllByUser(
        userId: string,
        page = 1,
        limit = 20,
    ) {
        const safePage = Math.max(1, page);
        const safeLimit = Math.min(50, Math.max(1, limit));

        return Conversation.find({
            userId: new Types.ObjectId(userId),
        })
            .sort({ updatedAt: -1 })
            .skip((safePage - 1) * safeLimit)
            .limit(safeLimit)
            .select("-messages");
    }

    /**
     * Append messages to an existing conversation.
     */
    async appendMessages(
        conversationId: string,
        userId: string,
        messages: IConversationMessage[],
    ) {
        if (
            !Types.ObjectId.isValid(conversationId) ||
            !Types.ObjectId.isValid(userId) ||
            messages.length === 0
        ) {
            return null;
        }

        return Conversation.findOneAndUpdate(
            {
                _id: new Types.ObjectId(conversationId),
                userId: new Types.ObjectId(userId),
            },
            {
                $push: {
                    messages: {
                        $each: messages,
                    },
                },
            },
            {
                new: true,
                runValidators: true,
            },
        );
    }

    /**
     * Remember the last investigated delivery.
     */
    async updateLastDeliveryId(
        conversationId: string,
        userId: string,
        deliveryId: string,
    ) {
        if (
            !Types.ObjectId.isValid(conversationId) ||
            !Types.ObjectId.isValid(userId) ||
            !Types.ObjectId.isValid(deliveryId)
        ) {
            return null;
        }

        return Conversation.findOneAndUpdate(
            {
                _id: new Types.ObjectId(conversationId),
                userId: new Types.ObjectId(userId),
            },
            {
                $set: {
                    lastDeliveryId: deliveryId,
                },
            },
            {
                new: true,
                runValidators: true,
            },
        );
    }

    /**
     * Update conversation title.
     */
    async updateTitle(
        conversationId: string,
        userId: string,
        title: string,
    ) {
        if (
            !Types.ObjectId.isValid(conversationId) ||
            !Types.ObjectId.isValid(userId)
        ) {
            return null;
        }

        return Conversation.findOneAndUpdate(
            {
                _id: new Types.ObjectId(conversationId),
                userId: new Types.ObjectId(userId),
            },
            {
                $set: {
                    title: title.trim().slice(0, 150),
                },
            },
            {
                new: true,
                runValidators: true,
            },
        );
    }

    async getConversationDetails(
        conversationId: string,
        userId: string,
    ) {
        if (
            !Types.ObjectId.isValid(conversationId) ||
            !Types.ObjectId.isValid(userId)
        ) {
            return null;
        }

        return Conversation.findOne({
            _id: new Types.ObjectId(conversationId),
            userId: new Types.ObjectId(userId),
        });
    }

    async deleteConversation(
        conversationId: string,
        userId: string,
    ) {
        if (
            !Types.ObjectId.isValid(conversationId) ||
            !Types.ObjectId.isValid(userId)
        ) {
            return null;
        }

        return Conversation.findOneAndDelete({
            _id: new Types.ObjectId(conversationId),
            userId: new Types.ObjectId(userId),
        });
    }


    async getSummary(
        conversationId: string,
        userId: string,
    ) {
        if (
            !Types.ObjectId.isValid(conversationId) ||
            !Types.ObjectId.isValid(userId)
        ) {
            return null;
        }

        return Conversation.findOne({
            _id: new Types.ObjectId(conversationId),
            userId: new Types.ObjectId(userId),
        }).select("summary summaryUpdatedAt summarizedMessageCount");
    }

    async updateSummary(
        conversationId: string,
        userId: string,
        summary: string,
        summarizedMessageCount: number,
    ) {
        if (
            !Types.ObjectId.isValid(conversationId) ||
            !Types.ObjectId.isValid(userId)
        ) {
            return null;
        }

        return Conversation.findOneAndUpdate(
            {
                _id: new Types.ObjectId(conversationId),
                userId: new Types.ObjectId(userId),
            },
            {
                $set: {
                    summary,
                    summaryUpdatedAt: new Date(),
                    summarizedMessageCount,
                },
            },
            {
                new: true,
                runValidators: true,
            },
        ).select("summary summaryUpdatedAt summarizedMessageCount");
    }

}

export const conversationRepository = new ConversationRepository();
