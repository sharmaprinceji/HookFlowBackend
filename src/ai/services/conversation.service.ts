
import OpenAI from "openai";
import { Types } from "mongoose";

import { conversationRepository } from "../repositories/conversation.repository.js";
import type { IConversationMessage } from "../models/conversation.model.js";

type ChatMessage =
    OpenAI.Chat.Completions.ChatCompletionMessageParam;

class ConversationService {
    /**
     * Create a new conversation.
     */
    async createConversation(
        userId: string,
        title = "New Conversation",
    ) {
        if (!Types.ObjectId.isValid(userId)) {
            throw new Error("Invalid user ID.");
        }

        return conversationRepository.create(userId, title);
    }

    /**
     * Retrieve conversation history for the authenticated user.
     */
    async getConversationHistory(
        conversationId: string,
        userId: string,
    ): Promise<ChatMessage[]> {
        const conversation =
            await conversationRepository.findByIdForUser(
                conversationId,
                userId,
            );

        if (!conversation) {
            throw new Error("Conversation not found.");
        }

        return conversation.messages.map((message) => {
            if (message.role === "user") {
                return {
                    role: "user",
                    content: message.content ?? "",
                };
            }

            if (message.role === "assistant") {
                return {
                    role: "assistant",
                    content: message.content,
                    ...(message.toolCalls
                        ? {
                            tool_calls:
                                message.toolCalls as OpenAI.Chat.Completions.ChatCompletionMessageToolCall[],
                        }
                        : {}),
                };
            }

            return {
                role: "tool",
                tool_call_id: message.toolCallId ?? "",
                content: message.content ?? "",
                ...(message.name ? { name: message.name } : {}),
            };
        });
    }

    /**
     * Persist messages in a conversation.
     */
    async saveMessages(
        conversationId: string,
        userId: string,
        messages: ChatMessage[],
    ) {
        if (messages.length === 0) {
            return null;
        }

        const storedMessages: IConversationMessage[] = messages.map(
            (message) => {
                if (message.role === "user") {
                    return {
                        role: "user",
                        content:
                            typeof message.content === "string"
                                ? message.content
                                : JSON.stringify(message.content),
                        createdAt: new Date(),
                    };
                }

                if (message.role === "assistant") {
                    return {
                        role: "assistant",
                        content:
                            typeof message.content === "string"
                                ? message.content
                                : null,
                        toolCalls: message.tool_calls
                            ? [...message.tool_calls]
                            : undefined,
                        createdAt: new Date(),
                    };
                }

                if (message.role === "tool") {
                    return {
                        role: "tool",
                        content:
                            typeof message.content === "string"
                                ? message.content
                                : JSON.stringify(message.content),
                        toolCallId: message.tool_call_id,
                        createdAt: new Date(),
                    };
                }

                throw new Error(
                    "Unsupported message type for conversation storage.",
                );
            },
        );

        return conversationRepository.appendMessages(
            conversationId,
            userId,
            storedMessages,
        );
    }

    /**
     * Update the last investigated delivery.
     */
    async rememberDelivery(
        conversationId: string,
        userId: string,
        deliveryId: string,
    ) {
        return conversationRepository.updateLastDeliveryId(
            conversationId,
            userId,
            deliveryId,
        );
    }

    /**
     * Retrieve the last investigated delivery ID.
     */
    async getLastDeliveryId(
        conversationId: string,
        userId: string,
    ): Promise<string | undefined> {
        const conversation =
            await conversationRepository.findByIdForUser(
                conversationId,
                userId,
            );

        return conversation?.lastDeliveryId;
    }


    async listConversations(
        userId: string,
        page = 1,
        limit = 20,
    ) {
        const safePage = Math.max(1, Math.floor(page));
        const safeLimit = Math.min(100, Math.max(1, Math.floor(limit)));

        const conversations =
            await conversationRepository.findAllByUser(
                userId,
                safePage,
                safeLimit,
            );

        return {
            conversations,
            pagination: {
                page: safePage,
                limit: safeLimit,
                hasMore: conversations.length === safeLimit,
            },
        };
    }

    async getConversation(
        conversationId: string,
        userId: string,
    ) {
        const conversation =
            await conversationRepository.getConversationDetails(
                conversationId,
                userId,
            );

        if (!conversation) {
            throw new Error("Conversation not found.");
        }

        return conversation;
    }

    async renameConversation(
        conversationId: string,
        userId: string,
        title: string,
    ) {
        const normalizedTitle = title.trim();

        if (!normalizedTitle || normalizedTitle.length > 100) {
            throw new Error("Title must contain 1-100 characters.");
        }

        const conversation =
            await conversationRepository.updateTitle(
                conversationId,
                userId,
                normalizedTitle,
            );

        if (!conversation) {
            throw new Error("Conversation not found.");
        }

        return conversation;
    }

    async deleteConversation(
        conversationId: string,
        userId: string,
    ) {
        const deletedConversation =
            await conversationRepository.deleteConversation(
                conversationId,
                userId,
            );

        if (!deletedConversation) {
            throw new Error("Conversation not found.");
        }

        return {
            deleted: true,
            conversationId,
        };
    }

    async getSummary(
        conversationId: string,
        userId: string,
    ) {
        const conversation = await conversationRepository.getSummary(
            conversationId,
            userId,
        );

        if (!conversation) {
            throw new Error("Conversation not found.");
        }

        return {
            summary: conversation.summary ?? "",
            summarizedMessageCount:
                conversation.summarizedMessageCount ?? 0,
            summaryUpdatedAt: conversation.summaryUpdatedAt,
        };
    }

    async updateSummary(
        conversationId: string,
        userId: string,
        summary: string,
        summarizedMessageCount: number,
    ) {
        const normalizedSummary = summary.trim();

        if (!normalizedSummary) {
            throw new Error("Summary cannot be empty.");
        }

        if (
            !Number.isInteger(summarizedMessageCount) ||
            summarizedMessageCount < 0
        ) {
            throw new Error("Invalid summarized message count.");
        }

        const updated = await conversationRepository.updateSummary(
            conversationId,
            userId,
            normalizedSummary,
            summarizedMessageCount,
        );

        if (!updated) {
            throw new Error("Conversation not found.");
        }

        return updated;
    }

}

export const conversationService = new ConversationService();
