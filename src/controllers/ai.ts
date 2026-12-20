import type { RequestHandler } from "express";
import { z } from "zod";
import { sendSuccess } from "../lib/response.js";
import { chatWithAssistant } from "../services/ai.js";

const chatSchema = z
  .object({
    message: z.string().trim().min(1).max(500),
    history: z
      .array(
        z
          .object({
            role: z.enum(["user", "assistant"]),
            content: z.string().max(500),
          })
          .strict(),
      )
      .max(10)
      .optional(),
  })
  .strict();

export const aiChatController: RequestHandler = async (request, response) => {
  const input = chatSchema.parse(request.body);
  const result = await chatWithAssistant(input);
  sendSuccess(response, result);
};
