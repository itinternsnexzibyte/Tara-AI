import { Router } from "express";
import { z } from "zod";
import { prisma } from "@tara/db";
import { env } from "../../config.js";
import { requireAuth } from "../../middleware/auth.js";
import { AppError, asyncHandler } from "../../middleware/error.js";
import { requirePermission } from "../access/permissions.js";
import { processEvent, receiveWebhook, WEBHOOK_PROVIDERS, type WebhookProvider } from "./service.js";

export const webhooksRouter = Router();

webhooksRouter.get(
  "/webhook-events",
  requireAuth,
  requirePermission("integrations.view"),
  asyncHandler(async (req, res) => {
    const status = z.enum(["RECEIVED", "PROCESSED", "IGNORED", "FAILED"]).optional().catch(undefined).parse(req.query.status);
    const items = await prisma.webhookEvent.findMany({
      where: { status },
      // The payload holds customer details, so the list leaves it out
      select: { id: true, provider: true, providerEventId: true, status: true, error: true, createdAt: true, processedAt: true },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    res.json({ items });
  })
);

webhooksRouter.post(
  "/webhook-events/:id/replay",
  requireAuth,
  requirePermission("integrations.manage"),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const event = await prisma.webhookEvent.findUnique({ where: { id } });
    if (!event) throw new AppError(404, "NOT_FOUND", "Webhook event not found.");
    if (event.status === "PROCESSED") throw new AppError(409, "ALREADY_PROCESSED", "This event was already processed.");
    const status = await processEvent(id);
    await prisma.auditLog.create({
      data: { userId: req.user!.id, action: "WEBHOOK_REPLAYED", entityType: "WEBHOOK", entityId: id, detailJson: JSON.stringify({ status }) },
    });
    const after = await prisma.webhookEvent.findUniqueOrThrow({ where: { id }, select: { error: true } });
    res.json({ status, error: after.error });
  })
);

// Meta's one-time subscription check
webhooksRouter.get("/webhooks/:provider", (req, res) => {
  const expected = req.params.provider === "meta" ? env.META_VERIFY_TOKEN : env.WHATSAPP_VERIFY_TOKEN;
  const challenge = req.query["hub.challenge"];
  if (expected && req.query["hub.mode"] === "subscribe" && req.query["hub.verify_token"] === expected && challenge) {
    res.type("text/plain").status(200).send(String(challenge));
    return;
  }
  throw new AppError(403, "WEBHOOK_VERIFY_FAILED", "Webhook verification token mismatch.");
});

webhooksRouter.post(
  "/webhooks/:provider",
  asyncHandler(async (req, res) => {
    const provider = String(req.params.provider) as WebhookProvider;
    if (!WEBHOOK_PROVIDERS.includes(provider)) throw new AppError(404, "UNKNOWN_PROVIDER", "Unknown webhook provider.");
    const origin = env.PUBLIC_API_URL.replace(/\/$/, "") || `${req.protocol}://${req.get("host")}`;
    res.json(
      await receiveWebhook({
        provider,
        rawBody: (req as unknown as { rawBody?: string }).rawBody ?? JSON.stringify(req.body ?? {}),
        headers: req.headers,
        url: `${origin}${req.originalUrl}`,
        payload: (req.body ?? {}) as Record<string, unknown>,
      })
    );
  })
);
