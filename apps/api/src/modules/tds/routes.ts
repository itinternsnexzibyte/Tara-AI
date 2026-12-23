import { Router } from "express";
import { prisma } from "@tara/db";
import { env } from "../../config.js";
import { getEmail, getLlm, getStorage, getVoice, getWhatsApp } from "../../lib/providers.js";
import { requireAuth } from "../../middleware/auth.js";
import { asyncHandler } from "../../middleware/error.js";
import { requirePermission } from "../access/permissions.js";
import { buildLeadAccessWhere, buildLeadRelationWhere, buildOwnerAccessWhere, isAdminRole, isExecutiveRole, getManagerTeamIds } from "../access/scope.js";

export const tdsRouter: Router = Router();

/* ================= INTEGRATIONS & AI AGENT STATUS ================= */
tdsRouter.get(
  "/integrations",
  requireAuth,
  requirePermission("integrations.view"),
  asyncHandler(async (_req, res) => {
    const llm = getLlm();
    const wa = getWhatsApp();
    const voice = getVoice();
    const email = getEmail();
    const storage = getStorage();

    res.json({
      items: [
        {
          id: "database",
          name: env.DATABASE_URL.startsWith("postgres") ? "PostgreSQL + pgvector" : "SQLite (Local Dev)",
          category: "Database",
          configured: true,
          status: "CONNECTED",
        },
        {
          id: "llm",
          name: `LLM Reasoning (${env.LLM_MODEL})`,
          category: "AI Engine",
          configured: llm.isConfigured(),
          status: llm.isConfigured() ? "CONNECTED" : "GROUNDED_FALLBACK",
          note: llm.isConfigured()
            ? "Live LLM API active (via LLM_API_KEY or OPENAI_API_KEY)"
            : "Set LLM_API_KEY (or OPENAI_API_KEY) in Render Environment / .env for live LLM responses",
        },
        {
          id: "whatsapp",
          name: wa.providerName() === "twilio" ? "WhatsApp (Twilio)" : "WhatsApp Business Cloud API",
          category: "Messaging",
          configured: wa.isConfigured(),
          status: wa.isConfigured() ? "CONNECTED" : "NOT_CONFIGURED",
          note: "Meta: WHATSAPP_TOKEN, WHATSAPP_PHONE_ID, WHATSAPP_APP_SECRET. Twilio: TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_WHATSAPP_FROM.",
        },
        {
          id: "sms",
          name: "SMS (Twilio)",
          category: "Messaging",
          configured: wa.isSmsConfigured(),
          status: wa.isSmsConfigured() ? "CONNECTED" : "NOT_CONFIGURED",
          note: "Requires TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN and TWILIO_SMS_FROM",
        },
        {
          id: "email",
          name: "Email (Brevo or SMTP)",
          category: "Messaging",
          configured: email.isConfigured(),
          status: email.isConfigured() ? "CONNECTED" : "NOT_CONFIGURED",
          note: "Requires BREVO_API_KEY and SMTP_FROM, or SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS and SMTP_FROM. Also needed for password reset emails.",
        },
        {
          id: "voice",
          name: "AI calling (Vapi)",
          category: "AI Calling",
          configured: voice.isConfigured(),
          status: voice.isConfigured() ? "CONNECTED" : "NOT_CONFIGURED",
          note: voice.isConfigured() ? "Webhook: /api/webhooks/voice" : `Missing ${voice.missing().join(", ")}`,
        },
        {
          id: "meta-leads",
          name: "Meta Lead Ads",
          category: "Lead sources",
          configured: Boolean(env.META_APP_SECRET && env.META_PAGE_ACCESS_TOKEN && env.META_VERIFY_TOKEN),
          status: env.META_APP_SECRET && env.META_PAGE_ACCESS_TOKEN && env.META_VERIFY_TOKEN ? "CONFIGURED" : "NOT_CONFIGURED",
          note: "Requires META_APP_SECRET, META_VERIFY_TOKEN and META_PAGE_ACCESS_TOKEN. Webhook: /api/webhooks/meta",
        },
        {
          id: "google-leads",
          name: "Google lead forms",
          category: "Lead sources",
          configured: Boolean(env.GOOGLE_LEAD_WEBHOOK_KEY || env.GOOGLE_LEAD_FORM_KEY),
          status: env.GOOGLE_LEAD_WEBHOOK_KEY || env.GOOGLE_LEAD_FORM_KEY ? "CONFIGURED" : "NOT_CONFIGURED",
          note: "Requires GOOGLE_LEAD_WEBHOOK_KEY. Webhook: /api/webhooks/google",
        },
        {
          id: "portal-leads",
          name: "Property portals",
          category: "Lead sources",
          configured: Boolean(env.PORTAL_WEBHOOK_SECRET),
          status: env.PORTAL_WEBHOOK_SECRET ? "CONFIGURED" : "NOT_CONFIGURED",
          note: "Requires PORTAL_WEBHOOK_SECRET. Webhook: /api/webhooks/portal, signed with X-Tara-Signature",
        },
        {
          id: "automation",
          name: "Follow-up automation",
          category: "Background Jobs",
          configured: true,
          status: "CONNECTED",
          note: "Runs inside the API every 5 minutes. Sending is switched on or off in Settings.",
        },
        {
          id: "s3",
          name: "S3-compatible object storage",
          category: "Media & Brochures",
          configured: storage.isRemote(),
          status: storage.isRemote() ? "CONFIGURED" : "LOCAL_DEV_STORAGE",
          note: storage.isRemote()
            ? undefined
            : "Files are kept on this server's disk and are lost when it redeploys. Set S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY, S3_SECRET_KEY.",
        },
      ],
    });
  })
);

tdsRouter.post(
  "/integrations/test-llm",
  requireAuth,
  requirePermission("integrations.manage"),
  asyncHandler(async (_req, res) => {
    const llm = getLlm();
    if (!llm.isConfigured()) {
      res.json({
        ok: false,
        status: "NOT_CONFIGURED",
        message: "Neither LLM_API_KEY nor OPENAI_API_KEY is set in server environment variables.",
      });
      return;
    }
    try {
      const reply = await llm.complete([
        { role: "system", content: "Reply with OK in 2 words." },
        { role: "user", content: "Ping" },
      ]);
      res.json({ ok: true, status: "CONNECTED", model: reply.model, sample: reply.content });
    } catch (err) {
      res.json({
        ok: false,
        status: "ERROR",
        message: err instanceof Error ? err.message : "LLM API request failed.",
      });
    }
  })
);

/* ================= FILTERED DASHBOARD & CSV EXPORT ================= */
tdsRouter.get(
  "/dashboard",
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = req.user!;
    const { source, projectId, ownerId } = req.query as Record<string, string | undefined>;
    const days = Number(req.query.days || 90);
    const since = Number.isFinite(days) && days > 0 ? new Date(Date.now() - days * 86_400_000) : undefined;
    const pick = (v?: string) => (v && v !== "ALL" ? v : undefined);
    const team = isAdminRole(user.role) ? null : isExecutiveRole(user.role) ? [user.id] : await getManagerTeamIds(user.id);
    const [relation, owned] = [await buildLeadRelationWhere(user), await buildOwnerAccessWhere(user)];

    const [leads, calls, followUps, visits, executives] = await Promise.all([
      prisma.lead.findMany({
        where: {
          AND: [
            await buildLeadAccessWhere(user),
            { createdAt: { gte: since }, source: pick(source), projectId: pick(projectId), ownerId: pick(ownerId) },
          ],
        },
      }),
      prisma.call.findMany({ where: relation }),
      prisma.followUp.findMany({ where: owned }),
      prisma.siteVisit.findMany({ where: owned }),
      prisma.user.findMany({
        where: { active: true, role: { not: "CUSTOMER" }, ...(team ? { id: { in: team } } : {}) },
        select: { id: true, name: true, role: true },
      }),
    ]);

    const now = new Date();
    const overdueFollowUps = followUps.filter((f) => f.status === "PENDING" && f.dueAt < now).length;
    const lostLeads = leads.filter((l) => l.stage === "LOST").length;

    const executivePerformance = executives.map((u) => {
      const assigned = leads.filter((l) => l.ownerId === u.id);
      const userVisits = visits.filter((v) => v.ownerId === u.id);
      return {
        id: u.id,
        name: u.name,
        role: u.role,
        leads: assigned.length,
        qualified: assigned.filter((l) => ["QUALIFIED", "VISIT_SCHEDULED", "VISIT_DONE", "CONVERTED"].includes(l.stage)).length,
        visits: userVisits.length,
        converted: assigned.filter((l) => l.stage === "CONVERTED").length,
      };
    });

    res.json({
      filteredTotal: leads.length,
      lostLeads,
      overdueFollowUps,
      aiCalls: {
        attempted: calls.length,
        completed: calls.filter((c) => c.status === "COMPLETED").length,
        failed: calls.filter((c) => c.status === "FAILED" || c.status === "PROVIDER_NOT_CONFIGURED").length,
      },
      executivePerformance,
    });
  })
);
