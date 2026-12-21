import { Router } from "express";
import {
  createFollowUpSchema,
  createKnowledgeChunkSchema,
  createSiteVisitSchema,
  queueCallSchema,
  updateFollowUpSchema,
  updateSiteVisitSchema,
} from "@tara/shared";
import { env } from "../../config.js";
import { requireAuth, requireRoles } from "../../middleware/auth.js";
import { asyncHandler, AppError } from "../../middleware/error.js";
import {
  approveKnowledgeChunk,
  createFollowUp,
  createKnowledgeChunk,
  createSiteVisit,
  getOverviewReport,
  listCalls,
  listFollowUps,
  listKnowledgeChunks,
  listSiteVisits,
  processSignedWebhook,
  queueOutboundCall,
  updateFollowUp,
  updateSiteVisit,
} from "./service.js";

export const operationsRouter = Router();

operationsRouter.get(
  "/reports/overview",
  requireAuth,
  asyncHandler(async (req, res) => {
    const data = await getOverviewReport(req.user!);
    res.json(data);
  })
);

operationsRouter.get(
  "/follow-ups",
  requireAuth,
  asyncHandler(async (req, res) => {
    const items = await listFollowUps(req.user!);
    res.json({ items });
  })
);

operationsRouter.post(
  "/follow-ups",
  requireAuth,
  asyncHandler(async (req, res) => {
    const input = createFollowUpSchema.parse(req.body);
    const followUp = await createFollowUp(req.user!, input);
    res.status(201).json({ followUp });
  })
);

operationsRouter.patch(
  "/follow-ups/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const input = updateFollowUpSchema.parse(req.body);
    const followUp = await updateFollowUp(req.user!, String(req.params.id), input);
    res.json({ followUp });
  })
);

operationsRouter.get(
  "/site-visits",
  requireAuth,
  asyncHandler(async (req, res) => {
    const items = await listSiteVisits(req.user!);
    res.json({ items });
  })
);

operationsRouter.post(
  "/site-visits",
  requireAuth,
  asyncHandler(async (req, res) => {
    const input = createSiteVisitSchema.parse(req.body);
    const siteVisit = await createSiteVisit(req.user!, input);
    res.status(201).json({ siteVisit });
  })
);

operationsRouter.patch(
  "/site-visits/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const input = updateSiteVisitSchema.parse(req.body);
    const siteVisit = await updateSiteVisit(req.user!, String(req.params.id), input);
    res.json({ siteVisit });
  })
);

operationsRouter.get(
  "/calls",
  requireAuth,
  asyncHandler(async (req, res) => {
    const items = await listCalls(req.user!);
    res.json({ items });
  })
);

operationsRouter.post(
  "/calls",
  requireAuth,
  asyncHandler(async (req, res) => {
    const input = queueCallSchema.parse(req.body);
    const result = await queueOutboundCall(req.user!, input);
    res.status(201).json(result);
  })
);

operationsRouter.get(
  "/knowledge",
  requireAuth,
  asyncHandler(async (req, res) => {
    const items = await listKnowledgeChunks(req.query.projectId as string | undefined);
    res.json({ items });
  })
);

operationsRouter.post(
  "/knowledge",
  requireAuth,
  requireRoles("ADMIN", "MANAGER"),
  asyncHandler(async (req, res) => {
    const input = createKnowledgeChunkSchema.parse(req.body);
    const chunk = await createKnowledgeChunk(req.user!, input);
    res.status(201).json({ chunk });
  })
);

operationsRouter.patch(
  "/knowledge/:id/approve",
  requireAuth,
  requireRoles("ADMIN", "MANAGER"),
  asyncHandler(async (req, res) => {
    const approved = Boolean(req.body?.approved ?? true);
    const chunk = await approveKnowledgeChunk(req.user!, String(req.params.id), approved);
    res.json({ chunk });
  })
);

// Webhook verification challenge (WhatsApp / Meta)
operationsRouter.get("/webhooks/:provider", (req, res) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];
  const expected =
    req.params.provider === "meta" ? env.META_VERIFY_TOKEN : env.WHATSAPP_VERIFY_TOKEN;
  if (mode === "subscribe" && token === expected && challenge) {
    res.status(200).send(String(challenge));
    return;
  }
  throw new AppError(403, "WEBHOOK_VERIFY_FAILED", "Webhook verification token mismatch.");
});

operationsRouter.post(
  "/webhooks/:provider",
  asyncHandler(async (req, res) => {
    const rawBody =
      (req as unknown as { rawBody?: string }).rawBody ?? JSON.stringify(req.body ?? {});
    const signature =
      (req.headers["x-hub-signature-256"] as string | undefined) ||
      (req.headers["x-tara-signature"] as string | undefined);
    const result = await processSignedWebhook({
      provider: String(req.params.provider),
      rawBody,
      signature,
      payload: (req.body ?? {}) as Record<string, unknown>,
    });
    res.status(200).json(result);
  })
);
