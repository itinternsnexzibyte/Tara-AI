import { prisma } from "@tara/db";
import {
  calculateLeadScore,
  maskPhone,
  normalizePhoneE164,
  type createLeadSchema,
  type leadImportSchema,
  type publicEnquirySchema,
  type updateLeadSchema,
} from "@tara/shared";
import type { z } from "zod";
import { logger } from "../../config.js";
import type { AuthUser } from "../../middleware/auth.js";
import { AppError } from "../../middleware/error.js";
import {
  assertCanAccessLead,
  assertCanAssignOwner,
  buildLeadAccessWhere,
  getManagerTeamIds,
  isExecutiveRole,
} from "../access/scope.js";
import { EXECUTIVE_ROLES } from "@tara/shared";

async function pickRoundRobinExecutive(): Promise<string | null> {
  const execs = await prisma.user.findMany({
    where: { role: { in: [...EXECUTIVE_ROLES] }, active: true },
    select: { id: true, _count: { select: { ownedLeads: true } } },
    orderBy: { createdAt: "asc" },
  });
  if (execs.length === 0) return null;
  execs.sort((a, b) => a._count.ownedLeads - b._count.ownedLeads);
  return execs[0]?.id ?? null;
}

/**
 * Public enquiry ingestion: validates, normalizes E.164, merges duplicates by (phone, projectId),
 * records explicit consent, logs activity, and scores transparently.
 */
export async function ingestPublicEnquiry(input: z.infer<typeof publicEnquirySchema>) {
  let phone: string;
  try {
    phone = normalizePhoneE164(input.phone);
  } catch {
    throw new AppError(400, "INVALID_PHONE", "Please enter a valid 10-digit mobile number.", {
      phone: "Enter a valid mobile number (e.g. 9876543210)",
    });
  }

  const projectId = input.projectId || null;
  const existing = await prisma.lead.findFirst({
    where: { phone, projectId },
  });

  const scoreResult = calculateLeadScore({
    budgetFit: Boolean(input.budgetText || input.budgetMaxPaise),
    locationAndTypeMatch: Boolean(input.preferredLocation || input.propertyType || projectId),
    buyingWithin3Months: /immediate|1|2|3\s*month/i.test(input.timeline ?? ""),
    visitRequested: Boolean(input.preferredVisitDate),
  });

  if (existing) {
    const merged = await prisma.lead.update({
      where: { id: existing.id },
      data: {
        name: input.name || existing.name,
        email: input.email || existing.email,
        preferredLocation: input.preferredLocation || existing.preferredLocation,
        propertyType: input.propertyType || existing.propertyType,
        configuration: input.configuration || existing.configuration,
        budgetText: input.budgetText || existing.budgetText,
        timeline: input.timeline || existing.timeline,
        score: Math.max(existing.score, scoreResult.total),
        scoreReason: scoreResult.reasons.join("; "),
      },
    });

    await prisma.consent.create({
      data: {
        leadId: merged.id,
        channel: "ALL",
        granted: true,
        source: input.source,
      },
    });

    await prisma.activity.create({
      data: {
        leadId: merged.id,
        type: "MERGED",
        actor: "Public Website",
        payloadJson: JSON.stringify({
          source: input.source,
          message: input.message,
          preferredVisitDate: input.preferredVisitDate,
        }),
      },
    });

    logger.info({ leadId: merged.id, phone: maskPhone(phone) }, "Merged repeat public enquiry");
    return { lead: merged, merged: true };
  }

  const ownerId = await pickRoundRobinExecutive();
  const created = await prisma.lead.create({
    data: {
      phone,
      name: input.name,
      email: input.email || null,
      source: input.source,
      campaign: input.campaign || input.utmCampaign || null,
      stage: input.preferredVisitDate ? "VISIT_SCHEDULED" : "NEW",
      score: scoreResult.total,
      scoreReason: scoreResult.reasons.join("; "),
      projectId,
      preferredLocation: input.preferredLocation || null,
      propertyType: input.propertyType || null,
      configuration: input.configuration || null,
      budgetText: input.budgetText || null,
      timeline: input.timeline || null,
      aiSummary: input.message || null,
      utmSource: input.utmSource || null,
      utmMedium: input.utmMedium || null,
      utmCampaign: input.utmCampaign || null,
      landingPageId: input.landingPageId || null,
      platformLeadId: input.platformLeadId || null,
      followUpRequired: true,
      nextFollowUpAt: new Date(Date.now() + 86_400_000),
      ownerId,
    },
  });

  if (input.landingPageId) {
    await prisma.landingPage
      .updateMany({
        where: { OR: [{ id: input.landingPageId }, { trackingId: input.landingPageId }] },
        data: { enquiriesCount: { increment: 1 } },
      })
      .catch(() => {});
  }

  // Schedule Day 1 follow-up task automatically for consented enquiries
  const day1Due = new Date(Date.now() + 86_400_000);
  day1Due.setHours(10, 30, 0, 0);
  await prisma.followUp.create({
    data: {
      leadId: created.id,
      ownerId,
      title: `Day 1 follow-up — ${created.name} (${created.configuration || created.propertyType || "Property"})`,
      channel: "WHATSAPP",
      dueAt: day1Due,
      status: "PENDING",
    },
  });

  await prisma.consent.create({
    data: {
      leadId: created.id,
      channel: "ALL",
      granted: true,
      source: input.source,
    },
  });

  await prisma.activity.create({
    data: {
      leadId: created.id,
      type: "CREATED",
      actor: "Public Website",
      payloadJson: JSON.stringify({
        source: input.source,
        utmSource: input.utmSource,
        message: input.message,
        preferredVisitDate: input.preferredVisitDate,
      }),
    },
  });

  if (input.preferredVisitDate && projectId) {
    const parsedDate = new Date(input.preferredVisitDate);
    const slotAt = Number.isNaN(parsedDate.getTime())
      ? new Date(Date.now() + 2 * 86_400_000)
      : parsedDate;
    await prisma.siteVisit.create({
      data: {
        leadId: created.id,
        projectId,
        ownerId,
        slotAt,
        status: "REQUESTED",
        notes: input.message || "Requested via website form",
      },
    });
  }

  logger.info({ leadId: created.id, phone: maskPhone(phone) }, "Created public enquiry lead");
  return { lead: created, merged: false };
}

export async function listLeads(
  user: AuthUser,
  filters: {
    page: number;
    limit: number;
    stage?: string;
    source?: string;
    ownerId?: string;
    projectId?: string;
    from?: string;
    to?: string;
    temperature?: string;
    search?: string;
  }
) {
  const scopeWhere = await buildLeadAccessWhere(user);
  const andConditions: Record<string, unknown>[] = [];
  if (Object.keys(scopeWhere).length > 0) andConditions.push(scopeWhere);

  if (filters.stage && filters.stage !== "ALL") andConditions.push({ stage: filters.stage });
  if (filters.source && filters.source !== "ALL") andConditions.push({ source: filters.source });
  if (filters.projectId && filters.projectId !== "ALL") {
    andConditions.push({ projectId: filters.projectId });
  }
  if (filters.from || filters.to) {
    const IST_MS = 5.5 * 60 * 60 * 1000;
    const range: { gte?: Date; lte?: Date } = {};
    if (filters.from) {
      const [y, m, d] = filters.from.split("-").map(Number);
      if (y && m && d) range.gte = new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0) - IST_MS);
    }
    if (filters.to) {
      const [y, m, d] = filters.to.split("-").map(Number);
      if (y && m && d) range.lte = new Date(Date.UTC(y, m - 1, d, 23, 59, 59, 999) - IST_MS);
    }
    andConditions.push({ createdAt: range });
  }
  if (filters.temperature) {
    const t = filters.temperature.toLowerCase();
    if (t === "hot") andConditions.push({ score: { gte: 70 } });
    else if (t === "warm") andConditions.push({ score: { gte: 40, lt: 70 } });
    else if (t === "cold") andConditions.push({ score: { lt: 40 } });
  }
  if (filters.ownerId && filters.ownerId !== "ALL" && !isExecutiveRole(user.role)) {
    if (filters.ownerId === "UNASSIGNED") {
      andConditions.push({ ownerId: null });
    } else {
      if (user.role === "MANAGER") {
        const teamIds = await getManagerTeamIds(user.id);
        if (!teamIds.includes(filters.ownerId)) {
          throw new AppError(403, "FORBIDDEN", "Cannot filter by an executive outside your team.");
        }
      }
      andConditions.push({ ownerId: filters.ownerId });
    }
  }
  if (filters.search?.trim()) {
    const q = filters.search.trim();
    andConditions.push({
      OR: [
        { name: { contains: q } },
        { phone: { contains: q } },
        { preferredLocation: { contains: q } },
        { configuration: { contains: q } },
      ],
    });
  }

  const where =
    andConditions.length === 0
      ? {}
      : andConditions.length === 1
        ? andConditions[0]!
        : { AND: andConditions };

  const [items, total] = await Promise.all([
    prisma.lead.findMany({
      where,
      include: {
        project: { select: { id: true, name: true, slug: true } },
        owner: { select: { id: true, name: true, email: true, role: true } },
      },
      orderBy: [{ score: "desc" }, { createdAt: "desc" }],
      skip: (filters.page - 1) * filters.limit,
      take: filters.limit,
    }),
    prisma.lead.count({ where }),
  ]);

  return {
    items,
    pagination: {
      page: filters.page,
      limit: filters.limit,
      total,
      pages: Math.max(1, Math.ceil(total / filters.limit)),
    },
  };
}

export async function getLeadById(user: AuthUser, leadId: string) {
  const lead = await prisma.lead.findUnique({
    where: { id: leadId },
    include: {
      project: { include: { location: true } },
      owner: { select: { id: true, name: true, email: true, role: true } },
      consents: { orderBy: { createdAt: "desc" } },
      activities: { orderBy: { createdAt: "desc" }, take: 50 },
      followUps: { orderBy: { dueAt: "asc" } },
      siteVisits: { include: { project: { select: { id: true, name: true } } }, orderBy: { slotAt: "desc" } },
      calls: { orderBy: { createdAt: "desc" } },
      conversations: {
        include: { messages: { orderBy: { createdAt: "asc" } } },
        orderBy: { updatedAt: "desc" },
      },
    },
  });

  if (!lead) throw new AppError(404, "LEAD_NOT_FOUND", "Lead not found.");
  await assertCanAccessLead(user, lead);
  return lead;
}

export async function createManualLead(user: AuthUser, input: z.infer<typeof createLeadSchema>) {
  let phone: string;
  try {
    phone = normalizePhoneE164(input.phone);
  } catch {
    throw new AppError(400, "INVALID_PHONE", "Invalid mobile number.", {
      phone: "Enter a valid mobile number",
    });
  }

  const projectId = input.projectId || null;
  const existing = await prisma.lead.findFirst({ where: { phone, projectId } });
  if (existing) {
    const merged = await prisma.lead.update({
      where: { id: existing.id },
      data: {
        name: input.name || existing.name,
        email: input.email || existing.email,
        preferredLocation: input.preferredLocation || existing.preferredLocation,
        configuration: input.configuration || existing.configuration,
        budgetText: input.budgetText || existing.budgetText,
        timeline: input.timeline || existing.timeline,
      },
    });
    await prisma.activity.create({
      data: {
        leadId: merged.id,
        type: "MERGED",
        actor: user.name,
        payloadJson: JSON.stringify({ notes: input.notes, source: input.source }),
      },
    });
    return { lead: merged, merged: true };
  }

  const ownerId =
    user.role === "EXECUTIVE" ? user.id : input.ownerId || (await pickRoundRobinExecutive());

  const lead = await prisma.lead.create({
    data: {
      phone,
      name: input.name,
      email: input.email || null,
      source: input.source,
      stage: "NEW",
      score: 40,
      projectId,
      preferredLocation: input.preferredLocation || null,
      propertyType: input.propertyType || null,
      configuration: input.configuration || null,
      budgetText: input.budgetText || null,
      timeline: input.timeline || null,
      aiSummary: input.notes || null,
      ownerId,
    },
  });

  if (input.consentGranted) {
    await prisma.consent.create({
      data: { leadId: lead.id, channel: "ALL", granted: true, source: input.source },
    });
  }

  await prisma.activity.create({
    data: {
      leadId: lead.id,
      type: "CREATED",
      actor: user.name,
      payloadJson: JSON.stringify({ source: input.source, notes: input.notes }),
    },
  });

  await prisma.auditLog.create({
    data: {
      userId: user.id,
      action: "LEAD_CREATED",
      entityType: "LEAD",
      entityId: lead.id,
      detailJson: JSON.stringify({ phone: maskPhone(phone) }),
    },
  });

  return { lead, merged: false };
}

export async function updateLead(
  user: AuthUser,
  leadId: string,
  input: z.infer<typeof updateLeadSchema>
) {
  const existing = await prisma.lead.findUnique({ where: { id: leadId } });
  if (!existing) throw new AppError(404, "LEAD_NOT_FOUND", "Lead not found.");
  await assertCanAccessLead(user, existing);
  if (input.ownerId !== undefined) {
    await assertCanAssignOwner(user, input.ownerId);
  }

  const updated = await prisma.lead.update({
    where: { id: leadId },
    data: {
      ...(input.name ? { name: input.name } : {}),
      ...(input.email !== undefined ? { email: input.email || null } : {}),
      ...(input.stage ? { stage: input.stage } : {}),
      ...(input.lostReason !== undefined ? { lostReason: input.lostReason } : {}),
      ...(input.priority ? { priority: input.priority } : {}),
      ...(input.score !== undefined ? { score: input.score } : {}),
      ...(input.scoreReason !== undefined ? { scoreReason: input.scoreReason } : {}),
      ...(input.ownerId !== undefined ? { ownerId: input.ownerId } : {}),
      ...(input.preferredLocation !== undefined ? { preferredLocation: input.preferredLocation } : {}),
      ...(input.propertyType !== undefined ? { propertyType: input.propertyType } : {}),
      ...(input.configuration !== undefined ? { configuration: input.configuration } : {}),
      ...(input.budgetText !== undefined ? { budgetText: input.budgetText } : {}),
      ...(input.timeline !== undefined ? { timeline: input.timeline } : {}),
      ...(input.financingNeed !== undefined ? { financingNeed: input.financingNeed } : {}),
      ...(input.objections !== undefined ? { objections: input.objections } : {}),
      ...(input.intentLevel !== undefined ? { intentLevel: input.intentLevel } : {}),
      ...(input.nextAction !== undefined ? { nextAction: input.nextAction } : {}),
      ...(input.followUpRequired !== undefined ? { followUpRequired: input.followUpRequired } : {}),
      ...(input.nextFollowUpAt !== undefined
        ? { nextFollowUpAt: input.nextFollowUpAt ? new Date(input.nextFollowUpAt) : null }
        : {}),
      ...(input.dndRegistered !== undefined ? { dndRegistered: input.dndRegistered } : {}),
      ...(input.optedOut !== undefined ? { optedOut: input.optedOut } : {}),
      ...(input.archived !== undefined ? { archivedAt: input.archived ? new Date() : null } : {}),
    },
    include: {
      project: { select: { id: true, name: true, slug: true } },
      owner: { select: { id: true, name: true, email: true, role: true } },
    },
  });

  if (input.stage && input.stage !== existing.stage) {
    await prisma.activity.create({
      data: {
        leadId,
        type: "STAGE_CHANGED",
        actor: user.name,
        payloadJson: JSON.stringify({ from: existing.stage, to: input.stage }),
      },
    });
  }

  if (input.ownerId !== undefined && input.ownerId !== existing.ownerId) {
    await prisma.activity.create({
      data: {
        leadId,
        type: "ASSIGNED",
        actor: user.name,
        payloadJson: JSON.stringify({ fromOwnerId: existing.ownerId, toOwnerId: input.ownerId }),
      },
    });
  }

  if (input.optedOut === true && !existing.optedOut) {
    await prisma.followUp.updateMany({
      where: { leadId, status: "PENDING" },
      data: { status: "CANCELLED", outcome: "Auto-stopped: lead opted out in CRM" },
    });
    await prisma.activity.create({
      data: {
        leadId,
        type: "OPT_OUT",
        actor: user.name,
        payloadJson: JSON.stringify({ reason: "Marked opted out in CRM" }),
      },
    });
  }

  if (input.note?.trim()) {
    await prisma.activity.create({
      data: {
        leadId,
        type: "NOTE",
        actor: user.name,
        payloadJson: JSON.stringify({ text: input.note.trim() }),
      },
    });
  }

  await prisma.auditLog.create({
    data: {
      userId: user.id,
      action: "LEAD_UPDATED",
      entityType: "LEAD",
      entityId: leadId,
      detailJson: JSON.stringify({ stage: updated.stage, ownerId: updated.ownerId }),
    },
  });

  return updated;
}

export async function importLeads(user: AuthUser, input: z.infer<typeof leadImportSchema>) {
  const results: Array<{
    rowIndex: number;
    name: string;
    phone: string;
    status: "VALID" | "DUPLICATE_MERGE" | "INVALID";
    error?: string;
  }> = [];

  let created = 0;
  let merged = 0;
  let invalid = 0;

  for (let i = 0; i < input.rows.length; i++) {
    const row = input.rows[i]!;
    let normalized: string;
    try {
      normalized = normalizePhoneE164(row.phone);
    } catch {
      invalid++;
      results.push({
        rowIndex: i + 1,
        name: row.name,
        phone: row.phone,
        status: "INVALID",
        error: "Invalid phone format",
      });
      continue;
    }

    const existing = await prisma.lead.findFirst({
      where: { phone: normalized, projectId: row.projectId || null },
    });

    if (input.mode === "preview") {
      results.push({
        rowIndex: i + 1,
        name: row.name,
        phone: normalized,
        status: existing ? "DUPLICATE_MERGE" : "VALID",
      });
      continue;
    }

    const res = await createManualLead(user, {
      name: row.name,
      phone: normalized,
      email: row.email || "",
      preferredLocation: row.preferredLocation,
      configuration: row.configuration,
      budgetText: row.budgetText,
      source: row.source || "IMPORT",
      projectId: row.projectId,
      consentGranted: true,
    });
    if (res.merged) {
      merged++;
      results.push({ rowIndex: i + 1, name: row.name, phone: normalized, status: "DUPLICATE_MERGE" });
    } else {
      created++;
      results.push({ rowIndex: i + 1, name: row.name, phone: normalized, status: "VALID" });
    }
  }

  if (input.mode === "commit") {
    const failedRows = results.filter((r) => r.status === "INVALID");
    await prisma.importJob.create({
      data: {
        userId: user.id,
        filename: "crm-import.csv",
        totalRows: input.rows.length,
        createdCount: created,
        mergedCount: merged,
        failedCount: invalid,
        failedRowsJson: JSON.stringify(failedRows),
        status: "COMPLETED",
      },
    });
  }

  return { mode: input.mode, created, merged, invalid, results };
}
