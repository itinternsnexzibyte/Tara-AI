import { Router } from "express";
import { chatMessageSchema } from "@tara/shared";
import { asyncHandler } from "../../middleware/error.js";
import { handleTaraChatMessage } from "./service.js";

export const chatRouter = Router();

chatRouter.post(
  "/chat/sessions/:id/messages",
  asyncHandler(async (req, res) => {
    const input = chatMessageSchema.parse(req.body);
    const result = await handleTaraChatMessage({
      sessionId: String(req.params.id),
      content: input.content,
      projectId: input.projectId,
      leadId: input.leadId,
      language: input.language,
    });
    res.json(result);
  })
);
