
import { z } from "zod";

export const askAgentSchema = z
    .object({
        question: z
            .string()
            .trim()
            .min(5, "Question must contain at least 5 characters")
            .max(2000, "Question cannot exceed 2000 characters"),

        conversationId: z
            .string()
            .regex(
                /^[a-fA-F0-9]{24}$/,
                "Invalid conversation ID",
            )
            .optional(),
    })
    .strict();

export type AskAgentDTO = z.infer<typeof askAgentSchema>;
