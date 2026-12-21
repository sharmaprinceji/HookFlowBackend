
import type {
    Request,
    Response,
    NextFunction,
} from "express";
import { z } from "zod";

import { askAgentSchema } from "../dto/ask-agent.dto.js";
import { agentService } from "../agent/agent.service.js";
import { conversationService } from "../services/conversation.service.js";

const conversationIdSchema = z.object({
    id: z.string().regex(/^[a-fA-F0-9]{24}$/, "Invalid conversation ID"),
});

const listQuerySchema = z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
});

const renameConversationSchema = z.object({
    title: z.string().trim().min(1).max(100),
});

class AIController {
    // Ask AI agent
    ask = async (
        req: Request,
        res: Response,
        next: NextFunction,
    ): Promise<void> => {
        try {
            if (!req.user) {
                res.status(401).json({
                    success: false,
                    message: "Authentication required",
                });
                return;
            }

            const parsed = askAgentSchema.safeParse(req.body);

            if (!parsed.success) {
                res.status(400).json({
                    success: false,
                    message: "Validation failed",
                    errors: parsed.error.issues.map((issue) => ({
                        field: issue.path.join("."),
                        message: issue.message,
                    })),
                });
                return;
            }

            const result = await agentService.ask(
                req.user.userId,
                parsed.data.question,
                parsed.data.conversationId,
            );

            res.status(200).json({
                success: true,
                message: "AI response generated successfully",
                data: {
                    answer: result.answer,
                    conversationId: result.conversationId,
                },
            });
        } catch (error) {
            next(error);
        }
    };


    askStream = async (
        req: Request,
        res: Response,
        next: NextFunction,
    ): Promise<void> => {
        try {
            if (!req.user) {
                res.status(401).json({
                    success: false,
                    message: "Authentication required",
                });
                return;
            }

            const parsed = askAgentSchema.safeParse(req.body);

            if (!parsed.success) {
                res.status(400).json({
                    success: false,
                    message: "Validation failed",
                    errors: parsed.error.issues.map((issue) => ({
                        field: issue.path.join("."),
                        message: issue.message,
                    })),
                });
                return;
            }

            // Configure Server-Sent Events.
            res.status(200);
            res.setHeader(
                "Content-Type",
                "text/event-stream; charset=utf-8",
            );
            res.setHeader("Cache-Control", "no-cache, no-transform");
            res.setHeader("Connection", "keep-alive");
            res.setHeader("X-Accel-Buffering", "no");

            res.flushHeaders();

            const sendEvent = (
                event: string,
                data: Record<string, unknown>,
            ) => {
                if (!res.writableEnded) {
                    res.write(
                        `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`,
                    );
                }
            };

            const result = await agentService.askStream(
                req.user.userId,
                parsed.data.question,
                parsed.data.conversationId,

                // Stream each generated text chunk.
                (content) => {
                    sendEvent("chunk", { content });
                },

                // Send conversation ID when available.
                (conversationId) => {
                    sendEvent("conversation", {
                        conversationId,
                    });
                },
            );

            sendEvent("done", {
                conversationId: result.conversationId,
            });

            res.end();
        } catch (error) {
            if (res.headersSent) {
                if (!res.writableEnded) {
                    res.write(
                        `event: error\ndata: ${JSON.stringify({
                            message:
                                error instanceof Error
                                    ? error.message
                                    : "AI streaming failed",
                        })}\n\n`,
                    );

                    res.end();
                }

                return;
            }

            next(error);
        }
    };


    // List conversations
    listConversations = async (
        req: Request,
        res: Response,
        next: NextFunction,
    ): Promise<void> => {
        try {
            if (!req.user) {
                res.status(401).json({
                    success: false,
                    message: "Authentication required",
                });
                return;
            }

            const parsed = listQuerySchema.safeParse(req.query);

            if (!parsed.success) {
                res.status(400).json({
                    success: false,
                    message: "Invalid pagination parameters",
                });
                return;
            }

            const result = await conversationService.listConversations(
                req.user.userId,
                parsed.data.page,
                parsed.data.limit,
            );

            res.status(200).json({
                success: true,
                message: "Conversations retrieved successfully",
                data: result,
            });
        } catch (error) {
            next(error);
        }
    };

    // Get conversation details
    getConversation = async (
        req: Request,
        res: Response,
        next: NextFunction,
    ): Promise<void> => {
        try {
            if (!req.user) {
                res.status(401).json({
                    success: false,
                    message: "Authentication required",
                });
                return;
            }

            const parsed = conversationIdSchema.safeParse(req.params);

            if (!parsed.success) {
                res.status(400).json({
                    success: false,
                    message: "Invalid conversation ID",
                });
                return;
            }

            const conversation = await conversationService.getConversation(
                parsed.data.id,
                req.user.userId,
            );

            res.status(200).json({
                success: true,
                message: "Conversation retrieved successfully",
                data: conversation,
            });
        } catch (error) {
            if (
                error instanceof Error &&
                error.message === "Conversation not found."
            ) {
                res.status(404).json({
                    success: false,
                    message: "Conversation not found",
                });
                return;
            }

            next(error);
        }
    };

    // Rename conversation
    renameConversation = async (
        req: Request,
        res: Response,
        next: NextFunction,
    ): Promise<void> => {
        try {
            if (!req.user) {
                res.status(401).json({
                    success: false,
                    message: "Authentication required",
                });
                return;
            }

            const params = conversationIdSchema.safeParse(req.params);
            const body = renameConversationSchema.safeParse(req.body);

            if (!params.success || !body.success) {
                res.status(400).json({
                    success: false,
                    message: "Validation failed",
                });
                return;
            }

            const conversation = await conversationService.renameConversation(
                params.data.id,
                req.user.userId,
                body.data.title,
            );

            res.status(200).json({
                success: true,
                message: "Conversation renamed successfully",
                data: conversation,
            });
        } catch (error) {
            if (
                error instanceof Error &&
                error.message === "Conversation not found."
            ) {
                res.status(404).json({
                    success: false,
                    message: "Conversation not found",
                });
                return;
            }

            next(error);
        }
    };

    // Delete conversation
    deleteConversation = async (
        req: Request,
        res: Response,
        next: NextFunction,
    ): Promise<void> => {
        try {
            if (!req.user) {
                res.status(401).json({
                    success: false,
                    message: "Authentication required",
                });
                return;
            }

            const parsed = conversationIdSchema.safeParse(req.params);

            if (!parsed.success) {
                res.status(400).json({
                    success: false,
                    message: "Invalid conversation ID",
                });
                return;
            }

            const result = await conversationService.deleteConversation(
                parsed.data.id,
                req.user.userId,
            );

            res.status(200).json({
                success: true,
                message: "Conversation deleted successfully",
                data: result,
            });
        } catch (error) {
            if (
                error instanceof Error &&
                error.message === "Conversation not found."
            ) {
                res.status(404).json({
                    success: false,
                    message: "Conversation not found",
                });
                return;
            }

            next(error);
        }
    };
}

export const aiController = new AIController();
