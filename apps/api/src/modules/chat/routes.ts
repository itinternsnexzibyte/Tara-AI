import { Router } from "express";
import rateLimit from "express-rate-limit";
import { prisma } from "@tara/db";
import { chatMessageSchema } from "@tara/shared";
import { env } from "../../config.js";
import { AppError, asyncHandler } from "../../middleware/error.js";
import { handleTaraChatMessage, listChatMessages } from "./service.js";

export const chatRouter = Router();
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const chatLimiter = rateLimit({
  windowMs: 5 * 60_000,
  max: env.NODE_ENV === "test" ? 5000 : 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { code: "RATE_LIMITED", message: "You are sending messages very quickly. Please wait a moment." },
});

chatRouter.post(
  "/chat/sessions/:id/messages",
  chatLimiter,
  asyncHandler(async (req, res) => {
    const input = chatMessageSchema.parse(req.body);
    const sessionId = String(req.params.id);
    if (sessionId.length > 80) throw new AppError(400, "INVALID_SESSION", "Invalid chat session.");
    // The website may only write to its own web chats, never to a WhatsApp or call conversation
    const existing = await prisma.conversation.findUnique({ where: { id: sessionId }, select: { channel: true } });
    if (existing && existing.channel !== "WEB_CHAT") throw new AppError(403, "FORBIDDEN", "Invalid chat session.");
    const { messageId: _internal, ...result } = {
      messageId: "",
      ...(await handleTaraChatMessage({
        sessionId,
        content: input.content,
        projectId: input.projectId,
        listingSlug: input.listingSlug,
        language: input.language,
      })),
    };
    res.json(result);
  })
);

chatRouter.get(
  "/chat/sessions/:id/messages",
  asyncHandler(async (req, res) => {
    // Only unguessable session ids may read back a chat
    if (!UUID.test(String(req.params.id))) throw new AppError(404, "NOT_FOUND", "Chat not found.");
    res.json(await listChatMessages(String(req.params.id), req.query.after as string | undefined));
  })
);
