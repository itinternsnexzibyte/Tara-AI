import { Router } from "express";
import { z } from "zod";
import { createLlmAdapter, createVoiceAdapter, createWhatsAppAdapter } from "@tara/adapters";
import { prisma } from "@tara/db";
import { formatPriceInr, LEAD_SOURCES } from "@tara/shared";
import { env } from "../../config.js";
import { requireAuth, requireRoles } from "../../middleware/auth.js";
import { AppError, asyncHandler } from "../../middleware/error.js";
import { assertCanAccessLead, buildLeadAccessWhere } from "../access/scope.js";

const createCampaignSchema = z.object({
  name: z.string().trim().min(2).max(160),
  channel: z.enum(LEAD_SOURCES),
  projectId: z.string().optional(),
  budgetPaise: z.number().int().nonnegative().default(0),
  utmCampaign: z.string().trim().max(120).optional(),
});

const createSaleSchema = z.object({
  leadId: z.string().min(1),
  projectId: z.string().min(1),
  unitId: z.string().optional(),
  amountPaise: z.number().int().positive(),
  status: z.enum(["BOOKED", "SOLD"]).default("BOOKED"),
  notes: z.string().trim().max(500).optional(),
});

const sendWhatsAppSchema = z.object({
  leadId: z.string().min(1),
  message: z.string().trim().min(2).max(2000),
  templateName: z.string().trim().max(80).optional(),
  channel: z.enum(["WHATSAPP", "SMS"]).default("WHATSAPP"),
});

const aiAgentConfigSchema = z.object({
  agentName: z.string().trim().min(2).max(60),
  tone: z.string().trim().min(2).max(80),
  languages: z.array(z.enum(["en", "te"])).min(1),
  welcomeEn: z.string().trim().min(10).max(500),
  welcomeTe: z.string().trim().min(10).max(500),
  callingWindowStart: z.string().regex(/^\d{2}:\d{2}$/),
  callingWindowEnd: z.string().regex(/^\d{2}:\d{2}$/),
  hotThreshold: z.number().int().min(50).max(100),
  warmThreshold: z.number().int().min(20).max(80),
  autoHandoffOnHot: z.boolean(),
});

let aiAgentConfig: z.infer<typeof aiAgentConfigSchema> = {
  agentName: "Tara",
  tone: "Calm, trustworthy, consultative real estate advisor",
  languages: ["en", "te"],
  welcomeEn:
    "Hello! I am Tara, an AI sales assistant for Tara Homes. Which location, property type, and budget suits you?",
  welcomeTe:
    "నమస్కారం! నేను తార, Tara Homes కోసం AI సేల్స్ అసిస్టెంట్. మీకు ఏ లొకేషన్, ప్రాపర్టీ టైప్ మరియు బడ్జెట్ సరిపోతుంది?",
  callingWindowStart: "09:30",
  callingWindowEnd: "19:30",
  hotThreshold: 70,
  warmThreshold: 40,
  autoHandoffOnHot: true,
};

export const tdsRouter: Router = Router();

/* ================= CAMPAIGNS ================= */
tdsRouter.get(
  "/campaigns",
  requireAuth,
  asyncHandler(async (_req, res) => {
    const items = await prisma.campaign.findMany({ orderBy: { createdAt: "desc" } });
    res.json({ items });
  })
);

tdsRouter.post(
  "/campaigns",
  requireAuth,
  requireRoles("ADMIN", "MANAGER"),
  asyncHandler(async (req, res) => {
    const input = createCampaignSchema.parse(req.body);
    const campaign = await prisma.campaign.create({
      data: {
        name: input.name,
        channel: input.channel,
        projectId: input.projectId || null,
        budgetPaise: input.budgetPaise,
        utmCampaign: input.utmCampaign || null,
      },
    });
    res.status(201).json({ campaign });
  })
);

/* ================= SALES / CONVERSIONS (Transactional) ================= */
tdsRouter.get(
  "/sales",
  requireAuth,
  asyncHandler(async (req, res) => {
    const where = req.user!.role === "EXECUTIVE" ? { executiveId: req.user!.id } : {};
    const sales = await prisma.sale.findMany({ where, orderBy: { closedAt: "desc" } });

    const [leads, projects, units, users] = await Promise.all([
      prisma.lead.findMany({ select: { id: true, name: true, phone: true } }),
      prisma.project.findMany({ select: { id: true, name: true } }),
      prisma.unit.findMany({ select: { id: true, number: true, config: true } }),
      prisma.user.findMany({ select: { id: true, name: true } }),
    ]);

    const leadMap = new Map(leads.map((l) => [l.id, l]));
    const projectMap = new Map(projects.map((p) => [p.id, p]));
    const unitMap = new Map(units.map((u) => [u.id, u]));
    const userMap = new Map(users.map((u) => [u.id, u]));

    const items = sales.map((s) => ({
      ...s,
      lead: leadMap.get(s.leadId) ?? null,
      project: projectMap.get(s.projectId) ?? null,
      unit: s.unitId ? unitMap.get(s.unitId) ?? null : null,
      executive: s.executiveId ? userMap.get(s.executiveId) ?? null : null,
    }));

    const totalRevenuePaise = sales.reduce((sum, s) => sum + s.amountPaise, 0);
    res.json({ items, totalRevenuePaise });
  })
);

tdsRouter.post(
  "/sales",
  requireAuth,
  asyncHandler(async (req, res) => {
    const input = createSaleSchema.parse(req.body);
    const lead = await prisma.lead.findUnique({ where: { id: input.leadId } });
    if (!lead) throw new AppError(404, "LEAD_NOT_FOUND", "Lead not found.");

    const sale = await prisma.$transaction(async (tx) => {
      if (input.unitId) {
        const unit = await tx.unit.findUnique({ where: { id: input.unitId } });
        if (!unit) throw new AppError(404, "UNIT_NOT_FOUND", "Unit not found.");
        if (unit.status === "SOLD") {
          throw new AppError(409, "UNIT_CONFLICT", "This unit is already marked SOLD.");
        }
        await tx.unit.update({
          where: { id: input.unitId },
          data: { status: input.status },
        });
      }

      const created = await tx.sale.create({
        data: {
          leadId: input.leadId,
          projectId: input.projectId,
          unitId: input.unitId || null,
          executiveId: lead.ownerId || req.user!.id,
          amountPaise: input.amountPaise,
          status: input.status,
          notes: input.notes || null,
        },
      });

      await tx.lead.update({
        where: { id: input.leadId },
        data: { stage: "CONVERTED" },
      });

      await tx.activity.create({
        data: {
          leadId: input.leadId,
          type: "SALE_RECORDED",
          actor: req.user!.name,
          payloadJson: JSON.stringify({
            saleId: created.id,
            amount: formatPriceInr(input.amountPaise),
            status: input.status,
          }),
        },
      });

      await tx.auditLog.create({
        data: {
          userId: req.user!.id,
          action: "SALE_RECORDED",
          entityType: "SALE",
          entityId: created.id,
          detailJson: JSON.stringify({ leadId: input.leadId, amountPaise: input.amountPaise }),
        },
      });

      return created;
    });

    res.status(201).json({ sale });
  })
);

/* ================= WHATSAPP MESSAGING & CONVERSATIONS ================= */
tdsRouter.get(
  "/conversations",
  requireAuth,
  asyncHandler(async (req, res) => {
    const where = req.user!.role === "EXECUTIVE" ? { lead: { ownerId: req.user!.id } } : {};
    const items = await prisma.conversation.findMany({
      where,
      include: {
        lead: { select: { id: true, name: true, phone: true } },
        messages: { orderBy: { createdAt: "desc" }, take: 5 },
      },
      orderBy: { updatedAt: "desc" },
      take: 30,
    });
    res.json({ items });
  })
);

tdsRouter.post(
  "/whatsapp/send",
  requireAuth,
  asyncHandler(async (req, res) => {
    const input = sendWhatsAppSchema.parse(req.body);
    const lead = await prisma.lead.findUnique({
      where: { id: input.leadId },
      include: { consents: { where: { granted: true } } },
    });
    if (!lead) throw new AppError(404, "LEAD_NOT_FOUND", "Lead not found.");
    await assertCanAccessLead(req.user!, lead);
    if (lead.optedOut) {
      throw new AppError(400, "LEAD_OPTED_OUT", "Opted-out leads cannot receive WhatsApp messages.");
    }
    if (lead.consents.length === 0) {
      throw new AppError(400, "CONSENT_REQUIRED", "Recorded consent is required before messaging.");
    }

    const wa = createWhatsAppAdapter({
      token: env.WHATSAPP_TOKEN,
      phoneId: env.WHATSAPP_PHONE_ID,
      twilioAccountSid: env.TWILIO_ACCOUNT_SID,
      twilioAuthToken: env.TWILIO_AUTH_TOKEN,
      twilioWhatsAppFrom: env.TWILIO_WHATSAPP_FROM,
      twilioDefaultContentSid: env.TWILIO_CONTENT_SID,
    });
    const sendResult =
      input.channel === "SMS"
        ? await wa.sendSms(lead.phone, input.message)
        : await wa.sendText(lead.phone, input.message, {
            contentSid: input.templateName?.startsWith("HX") ? input.templateName : undefined,
          });

    let conv = await prisma.conversation.findFirst({
      where: { leadId: lead.id, channel: input.channel },
    });
    if (!conv) {
      conv = await prisma.conversation.create({
        data: { leadId: lead.id, projectId: lead.projectId, channel: input.channel, status: "ACTIVE" },
      });
    }

    const msg = await prisma.message.create({
      data: {
        conversationId: conv.id,
        sender: "HUMAN",
        content: input.message,
        providerId: sendResult.providerMessageId || null,
      },
    });

    await prisma.activity.create({
      data: {
        leadId: lead.id,
        type: input.channel === "SMS" ? "SMS_MESSAGE" : "WHATSAPP_MESSAGE",
        actor: req.user!.name,
        payloadJson: JSON.stringify({
          channel: input.channel,
          status: sendResult.status,
          preview: input.message.slice(0, 80),
        }),
      },
    });

    res.status(201).json({ message: msg, provider: sendResult });
  })
);

/* ================= INTEGRATIONS & AI AGENT STATUS ================= */
tdsRouter.get(
  "/integrations",
  requireAuth,
  asyncHandler(async (_req, res) => {
    const llm = createLlmAdapter({
      apiKey: env.LLM_API_KEY,
      baseUrl: env.LLM_BASE_URL,
      model: env.LLM_MODEL,
    });
    const wa = createWhatsAppAdapter({
      token: env.WHATSAPP_TOKEN,
      phoneId: env.WHATSAPP_PHONE_ID,
      twilioAccountSid: env.TWILIO_ACCOUNT_SID,
      twilioAuthToken: env.TWILIO_AUTH_TOKEN,
      twilioWhatsAppFrom: env.TWILIO_WHATSAPP_FROM,
      twilioDefaultContentSid: env.TWILIO_CONTENT_SID,
    });
    const voice = createVoiceAdapter({ apiKey: env.VOICE_API_KEY });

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
          name: "WhatsApp Business Cloud API",
          category: "Messaging",
          configured: wa.isConfigured(),
          status: wa.isConfigured() ? "CONNECTED" : "NOT_CONFIGURED",
          note: "Requires WHATSAPP_TOKEN, WHATSAPP_PHONE_ID & WHATSAPP_APP_SECRET",
        },
        {
          id: "voice",
          name: "Voice / Telephony Provider",
          category: "AI Calling",
          configured: voice.isConfigured(),
          status: voice.isConfigured() ? "CONNECTED" : "NOT_CONFIGURED",
          note: "Requires VOICE_API_KEY & VOICE_WEBHOOK_SECRET",
        },
        {
          id: "redis",
          name: "Redis + BullMQ Worker",
          category: "Background Jobs",
          configured: Boolean(env.REDIS_URL),
          status: env.REDIS_URL ? "CONNECTED" : "STANDBY",
          note: "Start Redis via docker compose up and set REDIS_URL",
        },
        {
          id: "s3",
          name: "S3-Compatible Object Storage",
          category: "Media & Brochures",
          configured: Boolean(env.S3_ENDPOINT && env.S3_BUCKET),
          status: env.S3_ENDPOINT && env.S3_BUCKET ? "CONNECTED" : "LOCAL_DEV_STORAGE",
          note: "Set S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY, S3_SECRET_KEY",
        },
      ],
    });
  })
);

tdsRouter.post(
  "/integrations/test-llm",
  requireAuth,
  requireRoles("ADMIN", "SUPER_ADMIN", "BUSINESS_OWNER"),
  asyncHandler(async (_req, res) => {
    const llm = createLlmAdapter({
      apiKey: env.LLM_API_KEY,
      baseUrl: env.LLM_BASE_URL,
      model: env.LLM_MODEL,
    });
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
    const isExec = req.user!.role === "EXECUTIVE";
    const source = req.query.source as string | undefined;
    const projectId = req.query.projectId as string | undefined;
    const ownerId = isExec ? req.user!.id : (req.query.ownerId as string | undefined);
    const days = Number(req.query.days || 90);
    const since = Number.isFinite(days) && days > 0 ? new Date(Date.now() - days * 86_400_000) : undefined;

    const leadWhere: Record<string, unknown> = {
      ...(since ? { createdAt: { gte: since } } : {}),
      ...(source && source !== "ALL" ? { source } : {}),
      ...(projectId && projectId !== "ALL" ? { projectId } : {}),
      ...(ownerId && ownerId !== "ALL" ? { ownerId } : {}),
    };

    const [leads, calls, followUps, visits, executives] = await Promise.all([
      prisma.lead.findMany({ where: leadWhere }),
      prisma.call.findMany({
        where: isExec ? { lead: { ownerId: req.user!.id } } : {},
      }),
      prisma.followUp.findMany({
        where: isExec ? { ownerId: req.user!.id } : {},
      }),
      prisma.siteVisit.findMany({
        where: isExec ? { ownerId: req.user!.id } : {},
      }),
      prisma.user.findMany({
        where: { active: true },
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

tdsRouter.get(
  "/reports/export",
  requireAuth,
  asyncHandler(async (req, res) => {
    const where = await buildLeadAccessWhere(req.user!);
    const leads = await prisma.lead.findMany({
      where,
      include: {
        project: { select: { name: true } },
        owner: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    const escape = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const header = ["ID", "Name", "Phone", "Email", "Source", "Stage", "Score", "Location", "Config", "Budget", "Project", "Owner", "CreatedAt"];
    const rows = leads.map((l) =>
      [
        l.id,
        l.name,
        l.phone,
        l.email || "",
        l.source,
        l.stage,
        l.score,
        l.preferredLocation || "",
        l.configuration || "",
        l.budgetText || "",
        l.project?.name || "",
        l.owner?.name || "",
        l.createdAt.toISOString(),
      ]
        .map(escape)
        .join(",")
    );

    const csv = [header.join(","), ...rows].join("\n");
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", 'attachment; filename="tara-leads-report.csv"');
    res.send(csv);
  })
);

/* ================= TARA AI AGENT CONFIGURATION (PERSISTED + VERSIONED) ================= */
async function getOrCreateAiAgentConfig() {
  const existing = await prisma.aiAgentConfig.findUnique({ where: { id: "default" } });
  if (existing) {
    return {
      agentName: existing.agentName,
      tone: existing.tone,
      languages: JSON.parse(existing.languagesJson || '["en","te"]') as Array<"en" | "te">,
      welcomeEn: existing.welcomeEn,
      welcomeTe: existing.welcomeTe,
      callingWindowStart: existing.callingWindowStart,
      callingWindowEnd: existing.callingWindowEnd,
      hotThreshold: existing.hotThreshold,
      warmThreshold: existing.warmThreshold,
      autoHandoffOnHot: existing.autoHandoffOnHot,
      promptVersion: existing.promptVersion,
      updatedAt: existing.updatedAt,
    };
  }
  const created = await prisma.aiAgentConfig.create({
    data: {
      id: "default",
      agentName: aiAgentConfig.agentName,
      tone: aiAgentConfig.tone,
      languagesJson: JSON.stringify(aiAgentConfig.languages),
      welcomeEn: aiAgentConfig.welcomeEn,
      welcomeTe: aiAgentConfig.welcomeTe,
      callingWindowStart: aiAgentConfig.callingWindowStart,
      callingWindowEnd: aiAgentConfig.callingWindowEnd,
      hotThreshold: aiAgentConfig.hotThreshold,
      warmThreshold: aiAgentConfig.warmThreshold,
      autoHandoffOnHot: aiAgentConfig.autoHandoffOnHot,
      promptVersion: 1,
    },
  });
  return {
    ...aiAgentConfig,
    promptVersion: created.promptVersion,
    updatedAt: created.updatedAt,
  };
}

tdsRouter.get(
  "/ai-agent/config",
  requireAuth,
  asyncHandler(async (_req, res) => {
    const config = await getOrCreateAiAgentConfig();
    res.json({ config });
  })
);

tdsRouter.patch(
  "/ai-agent/config",
  requireAuth,
  requireRoles("ADMIN", "SUPER_ADMIN", "BUSINESS_OWNER", "MANAGER"),
  asyncHandler(async (req, res) => {
    const parsed = aiAgentConfigSchema.parse(req.body);
    const updated = await prisma.aiAgentConfig.upsert({
      where: { id: "default" },
      update: {
        agentName: parsed.agentName,
        tone: parsed.tone,
        languagesJson: JSON.stringify(parsed.languages),
        welcomeEn: parsed.welcomeEn,
        welcomeTe: parsed.welcomeTe,
        callingWindowStart: parsed.callingWindowStart,
        callingWindowEnd: parsed.callingWindowEnd,
        hotThreshold: parsed.hotThreshold,
        warmThreshold: parsed.warmThreshold,
        autoHandoffOnHot: parsed.autoHandoffOnHot,
        promptVersion: { increment: 1 },
      },
      create: {
        id: "default",
        agentName: parsed.agentName,
        tone: parsed.tone,
        languagesJson: JSON.stringify(parsed.languages),
        welcomeEn: parsed.welcomeEn,
        welcomeTe: parsed.welcomeTe,
        callingWindowStart: parsed.callingWindowStart,
        callingWindowEnd: parsed.callingWindowEnd,
        hotThreshold: parsed.hotThreshold,
        warmThreshold: parsed.warmThreshold,
        autoHandoffOnHot: parsed.autoHandoffOnHot,
        promptVersion: 1,
      },
    });
    await prisma.auditLog.create({
      data: {
        userId: req.user!.id,
        action: "AI_AGENT_CONFIG_UPDATED",
        entityType: "AI_AGENT",
        detailJson: JSON.stringify({ promptVersion: updated.promptVersion, ...parsed }),
      },
    });
    res.json({
      config: {
        ...parsed,
        promptVersion: updated.promptVersion,
        updatedAt: updated.updatedAt,
      },
    });
  })
);

/* ================= MARKETING ANALYTICS ================= */
tdsRouter.get(
  "/marketing/analytics",
  requireAuth,
  asyncHandler(async (_req, res) => {
    const [campaigns, leads, projects] = await Promise.all([
      prisma.campaign.findMany({ orderBy: { createdAt: "desc" } }),
      prisma.lead.findMany({ select: { id: true, source: true, campaign: true, projectId: true, stage: true } }),
      prisma.project.findMany({ select: { id: true, name: true, slug: true } }),
    ]);

    const projectVolume = projects.map((p) => {
      const pLeads = leads.filter((l) => l.projectId === p.id);
      const qualified = pLeads.filter((l) =>
        ["QUALIFIED", "VISIT_SCHEDULED", "VISIT_DONE", "NEGOTIATION", "CONVERTED"].includes(l.stage)
      ).length;
      return {
        projectId: p.id,
        name: p.name,
        slug: p.slug,
        leads: pLeads.length,
        qualified,
        qualifiedRate: pLeads.length ? Math.round((qualified / pLeads.length) * 100) : 0,
      };
    });

    const campaignMetrics = campaigns.map((c) => {
      const matched = leads.filter(
        (l) => (c.utmCampaign && l.campaign === c.utmCampaign) || l.source === c.channel
      );
      const cplPaise = matched.length > 0 ? Math.round(c.budgetPaise / matched.length) : 0;
      return {
        ...c,
        leadsCount: matched.length,
        costPerLeadPaise: cplPaise,
      };
    });

    res.json({ projectVolume, campaignMetrics });
  })
);
