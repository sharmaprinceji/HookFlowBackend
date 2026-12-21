
import mongoose, { Document, Schema, Types } from "mongoose";

export type ConversationRole = "user" | "assistant" | "tool";

export interface IConversationMessage {
    role: ConversationRole;
    content: string | null;
    toolCallId?: string;
    toolCalls?: unknown[];
    name?: string;
    createdAt: Date;
}

export interface IConversation extends Document {
    userId: Types.ObjectId;
    title: string;
    messages: IConversationMessage[];
    lastDeliveryId?: string;

    // Conversation memory
    summary?: string;
    summaryUpdatedAt?: Date;
    summarizedMessageCount: number;

    createdAt: Date;
    updatedAt: Date;
}

const conversationMessageSchema = new Schema<IConversationMessage>(
    {
        role: {
            type: String,
            enum: ["user", "assistant", "tool"],
            required: true,
        },
        content: {
            type: String,
            default: null,
        },
        toolCallId: {
            type: String,
        },
        toolCalls: {
            type: [Schema.Types.Mixed],
            default: undefined,
        },
        name: {
            type: String,
        },
        createdAt: {
            type: Date,
            default: Date.now,
        },
    },
    {
        _id: false,
    },
);

const conversationSchema = new Schema<IConversation>(
    {
        userId: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true,
        },
        title: {
            type: String,
            required: true,
            default: "New Conversation",
            maxlength: 150,
        },
        messages: {
            type: [conversationMessageSchema],
            default: [],
        },
        lastDeliveryId: {
            type: String,
            default: undefined,
        },
        // Persistent AI conversation memory
        summary: {
            type: String,
            default: undefined,
        },

        summaryUpdatedAt: {
            type: Date,
            default: undefined,
        },

        summarizedMessageCount: {
            type: Number,
            default: 0,
            min: 0,
        },
    },
    {
        timestamps: true,
    },
);

conversationSchema.index({ userId: 1, updatedAt: -1 });

export const Conversation = mongoose.model<IConversation>(
    "Conversation",
    conversationSchema,
);
