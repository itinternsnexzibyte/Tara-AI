import { createLlmAdapter, createVoiceAdapter, verifyHmacSignature } from "@tara/adapters";
import { prisma } from "@tara/db";
import type {
  createFollowUpSchema,
  createKnowledgeChunkSchema,
  createSiteVisitSchema,
  queueCallSchema,
  updateFollowUpSchema,
  updateSiteVisitSchema,
} from "@tara/shared";
import type { z } from "zod";
import { env } from "../../config.js";
import type { AuthUser } from "../../middleware/auth.js";
import { AppError } from "../../middleware/error.js";
import { assertCanAccessLead, buildOwnerAccessWhere } from "../access/scope.js";

export async function listFollowUps(user: AuthUser) {
  const where = await buildOwnerAccessWhere(user);
  return prisma.followUp.findMany({
    where,
    include: {
      lead: { select: { id: true, name: true, phone: true, configuration: true, preferredLocation: true } },
      owner: { select: { id: true, name: true } },
    },
    orderBy: { dueAt: "asc" },
  });
}

export async function createFollowUp(user: AuthUser, input: z.infer<typeof createFollowUpSchema>) {
  const lead = await prisma.lead.findUnique({ where: { id: input.leadId } });
  if (!lead) throw new AppError(404, "LEAD_NOT_FOUND", "Lead not found.");
  await assertCanAccessLead(user, lead);
  if (lead.optedOut) {
    throw new AppError(400, "LEAD_OPTED_OUT", "Cannot schedule follow-up for an opted-out lead.");
  }

  const item = await prisma.followUp.create({
    data: {
      leadId: input.leadId,
      ownerId: lead.ownerId || user.id,
      title: input.title,
      channel: input.channel,
      dueAt: new Date(input.dueAt),
      notes: input.notes,
      status: "PENDING",
    },
  });

  await prisma.activity.create({
    data: {
      leadId: input.leadId,
      type: "FOLLOW_UP_CREATED",
      actor: user.name,
      payloadJson: JSON.stringify({ title: input.title, dueAt: input.dueAt }),
    },
  });
  return item;
}

export async function updateFollowUp(
  user: AuthUser,
  id: string,
  input: z.infer<typeof updateFollowUpSchema>
) {
  const existing = await prisma.followUp.findUnique({ where: { id } });
  if (!existing) throw new AppError(404, "NOT_FOUND", "Follow-up not found.");
  if (user.role === "EXECUTIVE" && existing.ownerId !== user.id) {
    throw new AppError(403, "FORBIDDEN", "Not allowed to update another owner's follow-up.");
  }

  return prisma.followUp.update({
    where: { id },
    data: {
      ...(input.status ? { status: input.status } : {}),
      ...(input.outcome !== undefined ? { outcome: input.outcome } : {}),
      ...(input.dueAt ? { dueAt: new Date(input.dueAt) } : {}),
    },
  });
}

export async function listSiteVisits(user: AuthUser) {
  const where = await buildOwnerAccessWhere(user);
  return prisma.siteVisit.findMany({
    where,
    include: {
      lead: { select: { id: true, name: true, phone: true, configuration: true, budgetText: true } },
      project: { select: { id: true, name: true, slug: true } },
      owner: { select: { id: true, name: true } },
    },
    orderBy: { slotAt: "asc" },
  });
}

export async function createSiteVisit(user: AuthUser, input: z.infer<typeof createSiteVisitSchema>) {
  const lead = await prisma.lead.findUnique({ where: { id: input.leadId } });
  if (!lead) throw new AppError(404, "LEAD_NOT_FOUND", "Lead not found.");

  const visit = await prisma.siteVisit.create({
    data: {
      leadId: input.leadId,
      projectId: input.projectId,
      ownerId: lead.ownerId || user.id,
      slotAt: new Date(input.slotAt),
      status: "SCHEDULED",
      notes: input.notes,
    },
    include: {
      project: { select: { id: true, name: true } },
      lead: { select: { id: true, name: true } },
    },
  });

  await prisma.lead.update({
    where: { id: input.leadId },
    data: { stage: "VISIT_SCHEDULED" },
  });

  await prisma.activity.create({
    data: {
      leadId: input.leadId,
      type: "VISIT",
      actor: user.name,
      payloadJson: JSON.stringify({ project: visit.project.name, slotAt: input.slotAt }),
    },
  });

  return visit;
}

export async function updateSiteVisit(
  user: AuthUser,
  id: string,
  input: z.infer<typeof updateSiteVisitSchema>
) {
  const existing = await prisma.siteVisit.findUnique({ where: { id } });
  if (!existing) throw new AppError(404, "NOT_FOUND", "Site visit not found.");
  if (user.role === "EXECUTIVE" && existing.ownerId !== user.id) {
    throw new AppError(403, "FORBIDDEN", "Not allowed to update another owner's site visit.");
  }

  const updated = await prisma.siteVisit.update({
    where: { id },
    data: {
      ...(input.status ? { status: input.status } : {}),
      ...(input.slotAt ? { slotAt: new Date(input.slotAt) } : {}),
      ...(input.outcome !== undefined ? { outcome: input.outcome } : {}),
      ...(input.feedback !== undefined ? { feedback: input.feedback } : {}),
    },
  });

  if (input.status === "COMPLETED") {
    await prisma.lead.update({
      where: { id: existing.leadId },
      data: { stage: "VISIT_DONE" },
    });
  }

  return updated;
}

export async function queueOutboundCall(user: AuthUser, input: z.infer<typeof queueCallSchema>) {
  const lead = await prisma.lead.findUnique({
    where: { id: input.leadId },
    include: { consents: { where: { granted: true } } },
  });
  if (!lead) throw new AppError(404, "LEAD_NOT_FOUND", "Lead not found.");
  await assertCanAccessLead(user, lead);
  if (lead.optedOut) {
    throw new AppError(400, "LEAD_OPTED_OUT", "Opted-out leads can never be contacted.");
  }
  if (lead.dndRegistered) {
    throw new AppError(400, "LEAD_DND_REGISTERED", "Lead is on the Do-Not-Disturb list and cannot be called.");
  }
  if (lead.consents.length === 0) {
    throw new AppError(400, "CONSENT_REQUIRED", "Recorded customer consent is required before calling.");
  }

  // Duplicate call job guard (within 5 minutes)
  const recentQueued = await prisma.call.findFirst({
    where: {
      leadId: lead.id,
      status: { in: ["QUEUED", "INITIATED"] },
      createdAt: { gte: new Date(Date.now() - 5 * 60 * 1000) },
    },
  });
  if (recentQueued) {
    throw new AppError(
      409,
      "DUPLICATE_CALL_JOB",
      "A call for this lead was already queued in the last 5 minutes."
    );
  }

  // IST calling window enforcement (09:30–19:30 IST, bypassed only in automated test env)
  if (env.NODE_ENV !== "test") {
    const config = await prisma.aiAgentConfig.findUnique({ where: { id: "default" } });
    const startStr = config?.callingWindowStart || "09:30";
    const endStr = config?.callingWindowEnd || "19:30";
    const ist = new Date(Date.now() + 5.5 * 3_600_000);
    const hhmm = `${String(ist.getUTCHours()).padStart(2, "0")}:${String(ist.getUTCMinutes()).padStart(2, "0")}`;
    if (hhmm < startStr || hhmm > endStr) {
      throw new AppError(
        400,
        "OUTSIDE_CALLING_WINDOW",
        `Outbound AI calls are restricted to ${startStr}–${endStr} IST (currently ${hhmm} IST).`
      );
    }
  }

  const voice = createVoiceAdapter({ apiKey: env.VOICE_API_KEY });
  const providerRes = await voice.initiateCall({
    toE164: lead.phone,
    leadId: lead.id,
    language: input.language,
    contextSummary: lead.aiSummary || `${lead.configuration || "Property"} enquiry`,
  });

  const call = await prisma.call.create({
    data: {
      leadId: lead.id,
      providerCallId: providerRes.providerCallId || null,
      language: input.language,
      status: providerRes.status,
      outcome: providerRes.error || "Queued with voice provider",
    },
  });

  await prisma.activity.create({
    data: {
      leadId: lead.id,
      type: "CALL",
      actor: user.name,
      payloadJson: JSON.stringify({ callId: call.id, status: call.status, language: input.language }),
    },
  });

  return { call, provider: providerRes };
}

export async function listCalls(user: AuthUser) {
  const where = user.role === "EXECUTIVE" ? { lead: { ownerId: user.id } } : {};
  return prisma.call.findMany({
    where,
    include: {
      lead: { select: { id: true, name: true, phone: true, configuration: true, preferredLocation: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
}

export async function listKnowledgeChunks(projectId?: string) {
  return prisma.knowledgeChunk.findMany({
    where: projectId && projectId !== "ALL" ? { projectId } : {},
    include: { project: { select: { id: true, name: true } } },
    orderBy: [{ approved: "asc" }, { updatedAt: "desc" }],
  });
}

export async function createKnowledgeChunk(
  user: AuthUser,
  input: z.infer<typeof createKnowledgeChunkSchema>
) {
  let embeddingJson: string | null = null;
  if (env.LLM_API_KEY) {
    try {
      const llm = createLlmAdapter({
        apiKey: env.LLM_API_KEY,
        baseUrl: env.LLM_BASE_URL,
        model: env.LLM_MODEL,
        embeddingModel: env.EMBEDDING_MODEL,
      });
      const vec = await llm.embed(`${input.title}\n${input.category}\n${input.text}`);
      if (vec) embeddingJson = JSON.stringify(vec);
    } catch {
      // Non-blocking: lexical RAG continues if embedding provider fails
    }
  }

  const chunk = await prisma.knowledgeChunk.create({
    data: {
      projectId: input.projectId,
      title: input.title,
      category: input.category,
      text: input.text,
      embeddingJson,
      approved: false,
      version: 1,
    },
  });
  await prisma.auditLog.create({
    data: {
      userId: user.id,
      action: "KNOWLEDGE_CREATED",
      entityType: "KNOWLEDGE_CHUNK",
      entityId: chunk.id,
    },
  });
  return chunk;
}

export async function approveKnowledgeChunk(user: AuthUser, id: string, approved: boolean) {
  const chunk = await prisma.knowledgeChunk.update({
    where: { id },
    data: {
      approved,
      lastVerifiedAt: approved ? new Date() : null,
      version: { increment: 1 },
    },
  });
  await prisma.auditLog.create({
    data: {
      userId: user.id,
      action: approved ? "KNOWLEDGE_APPROVED" : "KNOWLEDGE_REVOKED",
      entityType: "KNOWLEDGE_CHUNK",
      entityId: chunk.id,
    },
  });
  return chunk;
}

/**
 * Real database-backed CRM Overview & Reports (zero hardcoded metrics).
 */
export async function getOverviewReport(user: AuthUser) {
  const leadWhere = user.role === "EXECUTIVE" ? { ownerId: user.id } : {};

  const [leads, visits, units, pendingFollowUps] = await Promise.all([
    prisma.lead.findMany({
      where: leadWhere,
      include: { project: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.siteVisit.findMany({
      where: user.role === "EXECUTIVE" ? { ownerId: user.id } : {},
    }),
    prisma.unit.findMany(),
    prisma.followUp.count({
      where: {
        status: "PENDING",
        ...(user.role === "EXECUTIVE" ? { ownerId: user.id } : {}),
      },
    }),
  ]);

  const totalLeads = leads.length;
  const qualifiedLeads = leads.filter((l) =>
    ["QUALIFIED", "VISIT_SCHEDULED", "VISIT_DONE", "NEGOTIATION", "CONVERTED"].includes(l.stage)
  ).length;
  const siteVisitsCount = visits.length;
  const convertedLeads = leads.filter((l) => l.stage === "CONVERTED").length;

  // Weekly trend (W1..W6 across last 42 days)
  const now = Date.now();
  const weekly = Array.from({ length: 6 }, (_, idx) => {
    const weekOffset = 5 - idx;
    const end = now - weekOffset * 7 * 86_400_000;
    const start = end - 7 * 86_400_000;
    const count = leads.filter((l) => {
      const t = l.createdAt.getTime();
      return t >= start && t <= end;
    }).length;
    return { week: `W${idx + 1}`, leads: count };
  });

  // Lead sources breakdown
  const sourceCounts = new Map<string, number>();
  for (const l of leads) {
    sourceCounts.set(l.source, (sourceCounts.get(l.source) ?? 0) + 1);
  }
  const sourceLabels: Record<string, string> = {
    META_ADS: "Meta ads",
    WEBSITE: "Website",
    WHATSAPP: "WhatsApp",
    IMPORT: "Import",
    GOOGLE_ADS: "Google ads",
    MANUAL: "Manual",
    REFERRAL: "Referral",
  };
  const leadSources = Array.from(sourceCounts.entries())
    .map(([source, count]) => ({
      source,
      label: sourceLabels[source] ?? source,
      count,
    }))
    .sort((a, b) => b.count - a.count);

  const hotLeadsWaiting = leads
    .filter((l) => l.score >= 70 && !l.optedOut && l.stage !== "CONVERTED" && l.stage !== "LOST")
    .slice(0, 6)
    .map((l) => ({
      id: l.id,
      name: l.name,
      configuration: l.configuration || l.propertyType || "Property",
      budgetText: l.budgetText || "Budget TBD",
      preferredLocation: l.preferredLocation || l.project?.name || "Hyderabad",
      score: l.score,
      stage: l.stage,
    }));

  const availableUnits = units.filter((u) => u.status === "AVAILABLE").length;

  return {
    kpis: {
      totalLeads,
      qualifiedLeads,
      siteVisits: siteVisitsCount,
      convertedLeads,
      availableUnits,
      totalUnits: units.length,
      pendingFollowUps,
    },
    leadsPerWeek: weekly,
    leadSources,
    hotLeadsWaiting,
  };
}

/**
 * Signed, idempotent webhook intake for WhatsApp, Voice, and Meta Lead Ads.
 */
export async function processSignedWebhook(input: {
  provider: string;
  rawBody: string;
  signature: string | undefined;
  payload: Record<string, unknown>;
}) {
  const secretMap: Record<string, string> = {
    whatsapp: env.WHATSAPP_APP_SECRET,
    meta: env.META_APP_SECRET,
    voice: env.VOICE_WEBHOOK_SECRET,
  };
  const secret = secretMap[input.provider] ?? "";
  if (secret) {
    const ok = verifyHmacSignature(input.rawBody, input.signature, secret);
    if (!ok) {
      throw new AppError(401, "INVALID_SIGNATURE", "Webhook signature verification failed.");
    }
  }
  if (input.provider === "google" && env.GOOGLE_LEAD_FORM_KEY) {
    if (String(input.payload.google_key || "") !== env.GOOGLE_LEAD_FORM_KEY) {
      throw new AppError(401, "INVALID_SIGNATURE", "Google Lead Form google_key mismatch.");
    }
  }

  const eventId =
    String(
      input.payload.lead_id ||
        input.payload.MessageSid ||
        input.payload.SmsSid ||
        input.payload.id ||
        input.payload.eventId ||
        ""
    ) || `${input.provider}:${Date.now()}`;

  const existing = await prisma.webhookEvent.findUnique({
    where: { providerEventId: eventId },
  });
  if (existing) {
    return { duplicate: true, eventId };
  }

  const event = await prisma.webhookEvent.create({
    data: {
      provider: input.provider,
      providerEventId: eventId,
      payloadJson: input.rawBody,
      processedAt: new Date(),
      status: "PROCESSED",
    },
  });

  // Persist inbound Google Ads Lead Form Extension submissions
  if (input.provider === "google" && Array.isArray(input.payload.user_column_data)) {
    const cols = input.payload.user_column_data as Array<{
      column_id?: string;
      string_value?: string;
    }>;
    const findCol = (id: string) =>
      cols.find((c) => c.column_id?.toUpperCase() === id)?.string_value?.trim() || "";
    const rawPhone = findCol("PHONE_NUMBER");
    const name = findCol("FULL_NAME") || "Google Ads Lead";
    const email = findCol("EMAIL") || null;
    if (rawPhone) {
      const digits = rawPhone.replace(/\D/g, "");
      const phone = digits.length === 10 ? `+91${digits}` : rawPhone.startsWith("+") ? rawPhone : `+${digits}`;
      const existingLead = await prisma.lead.findFirst({ where: { phone, projectId: null } });
      if (!existingLead) {
        const created = await prisma.lead.create({
          data: {
            phone,
            name,
            email,
            source: "GOOGLE_ADS",
            campaign: input.payload.campaign_id ? String(input.payload.campaign_id) : null,
            platformLeadId: eventId,
            stage: "NEW",
            score: 45,
            scoreReason: "Captured via Google Ads Lead Form webhook",
          },
        });
        await prisma.consent.create({
          data: { leadId: created.id, channel: "ALL", granted: true, source: "GOOGLE_ADS" },
        });
      }
    }
  }

  // Persist inbound Twilio SMS / WhatsApp replies & handle STOP opt-outs
  const rawFrom = typeof input.payload.From === "string" ? input.payload.From.trim() : "";
  const rawBodyText = typeof input.payload.Body === "string" ? input.payload.Body.trim() : "";
  if (rawFrom && rawBodyText) {
    const isWhatsApp = rawFrom.startsWith("whatsapp:");
    const phone = rawFrom.replace(/^whatsapp:/i, "");
    const channel = isWhatsApp ? "WHATSAPP" : "SMS";

    const lead = await prisma.lead.findFirst({ where: { phone } });
    if (lead) {
      let conv = await prisma.conversation.findFirst({
        where: { leadId: lead.id, channel },
      });
      if (!conv) {
        conv = await prisma.conversation.create({
          data: { leadId: lead.id, projectId: lead.projectId, channel, status: "ACTIVE" },
        });
      }
      await prisma.message.create({
        data: {
          conversationId: conv.id,
          sender: "USER",
          content: rawBodyText,
          providerId: eventId,
        },
      });
      if (/^(stop|unsubscribe|cancel|quit)$/i.test(rawBodyText)) {
        await prisma.lead.update({ where: { id: lead.id }, data: { optedOut: true } });
        await prisma.followUp.updateMany({
          where: { leadId: lead.id, status: "PENDING" },
          data: { status: "CANCELLED", outcome: `Auto-stopped on ${channel} STOP reply` },
        });
        await prisma.activity.create({
          data: {
            leadId: lead.id,
            type: "OPT_OUT",
            actor: "Webhook",
            payloadJson: JSON.stringify({ channel, reason: rawBodyText }),
          },
        });
      }
    }
  }

  return { duplicate: false, eventId: event.providerEventId };
}
