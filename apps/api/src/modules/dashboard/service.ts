import { createLlmAdapter, createVoiceAdapter, createWhatsAppAdapter } from "@tara/adapters";
import { prisma } from "@tara/db";
import { getLeadTemperature, type DashboardFilters } from "@tara/shared";
import { env } from "../../config.js";
import type { AuthUser } from "../../middleware/auth.js";
import { AppError } from "../../middleware/error.js";
import { buildLeadAccessWhere, getManagerTeamIds } from "../access/scope.js";

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

/**
 * Returns start and end UTC Date objects for "today" in Asia/Kolkata (IST = UTC+05:30).
 */
export function getIstTodayBounds(now = new Date()): { start: Date; end: Date; istDateLabel: string } {
  const istShifted = new Date(now.getTime() + IST_OFFSET_MS);
  const y = istShifted.getUTCFullYear();
  const m = istShifted.getUTCMonth();
  const d = istShifted.getUTCDate();
  const startUtcMs = Date.UTC(y, m, d, 0, 0, 0, 0) - IST_OFFSET_MS;
  const endUtcMs = Date.UTC(y, m, d, 23, 59, 59, 999) - IST_OFFSET_MS;
  const istDateLabel = `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  return { start: new Date(startUtcMs), end: new Date(endUtcMs), istDateLabel };
}

/**
 * Parse YYYY-MM-DD filter bounds in Asia/Kolkata timezone.
 */
function parseIstDateRange(from?: string, to?: string): { gte?: Date; lte?: Date } | undefined {
  if (!from && !to) return undefined;
  const range: { gte?: Date; lte?: Date } = {};
  if (from) {
    const [y, m, d] = from.split("-").map(Number);
    if (y && m && d) range.gte = new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0) - IST_OFFSET_MS);
  }
  if (to) {
    const [y, m, d] = to.split("-").map(Number);
    if (y && m && d) range.lte = new Date(Date.UTC(y, m - 1, d, 23, 59, 59, 999) - IST_OFFSET_MS);
  }
  return range;
}

/**
 * Single shared definition of conversion rate:
 * converted / assigned in selected period; null when assigned is 0 (UI renders "—").
 */
export function computeConversionRate(converted: number, assigned: number): number | null {
  if (assigned <= 0) return null;
  return Math.round((converted / assigned) * 100);
}

const QUALIFIED_STAGES = [
  "QUALIFIED",
  "VISIT_SCHEDULED",
  "VISIT_DONE",
  "NEGOTIATION",
  "CONVERTED",
];

const CONTACTED_STAGES = [
  "AI_ENGAGED",
  "CONTACTED",
  "INTERESTED",
  "QUALIFIED",
  "VISIT_SCHEDULED",
  "VISIT_DONE",
  "NEGOTIATION",
  "CONVERTED",
];

function buildCommonLeadWhere(
  scopeWhere: Record<string, unknown>,
  filters: DashboardFilters,
  allowedOwnerIds?: string[]
): Record<string, unknown> {
  const andConditions: Record<string, unknown>[] = [];
  if (Object.keys(scopeWhere).length > 0) andConditions.push(scopeWhere);

  const createdRange = parseIstDateRange(filters.from, filters.to);
  if (createdRange) andConditions.push({ createdAt: createdRange });
  if (filters.projectId && filters.projectId !== "ALL") {
    andConditions.push({ projectId: filters.projectId });
  }
  if (filters.source) {
    andConditions.push({ source: filters.source });
  }
  if (filters.ownerId && filters.ownerId !== "ALL") {
    if (filters.ownerId === "UNASSIGNED") {
      andConditions.push({ ownerId: null });
    } else {
      if (allowedOwnerIds && !allowedOwnerIds.includes(filters.ownerId)) {
        throw new AppError(403, "FORBIDDEN", "Cannot filter by an executive outside your team.");
      }
      andConditions.push({ ownerId: filters.ownerId });
    }
  }

  return andConditions.length === 0
    ? {}
    : andConditions.length === 1
      ? andConditions[0]!
      : { AND: andConditions };
}

/* ================= ADMIN DASHBOARD (/api/dashboard/admin) ================= */
export async function getAdminDashboard(user: AuthUser, filters: DashboardFilters) {
  if (user.role !== "ADMIN") {
    throw new AppError(403, "FORBIDDEN", "Admin access required.");
  }

  const leadWhere = buildCommonLeadWhere({}, filters);
  const createdRange = parseIstDateRange(filters.from, filters.to);
  const callWhere = createdRange ? { createdAt: createdRange } : {};

  const [
    totalLeads,
    newLeads,
    qualifiedLeads,
    convertedLeads,
    lostLeads,
    availableUnits,
    totalUnits,
    sourceGroups,
    leadDates,
    callsAttempted,
    callsAnswered,
    callsFailed,
    recentAuditLogs,
    projects,
    executives,
  ] = await Promise.all([
    prisma.lead.count({ where: leadWhere }),
    prisma.lead.count({ where: { AND: [leadWhere, { stage: "NEW" }] } }),
    prisma.lead.count({ where: { AND: [leadWhere, { stage: { in: QUALIFIED_STAGES } }] } }),
    prisma.lead.count({ where: { AND: [leadWhere, { stage: "CONVERTED" }] } }),
    prisma.lead.count({ where: { AND: [leadWhere, { stage: "LOST" }] } }),
    prisma.unit.count({
      where: {
        status: "AVAILABLE",
        ...(filters.projectId && filters.projectId !== "ALL" ? { projectId: filters.projectId } : {}),
      },
    }),
    prisma.unit.count({
      where: filters.projectId && filters.projectId !== "ALL" ? { projectId: filters.projectId } : {},
    }),
    prisma.lead.groupBy({
      by: ["source"],
      where: leadWhere,
      _count: { _all: true },
    }),
    prisma.lead.findMany({
      where: leadWhere,
      select: { createdAt: true, stage: true },
    }),
    prisma.call.count({ where: callWhere }),
    prisma.call.count({ where: { ...callWhere, status: "COMPLETED" } }),
    prisma.call.count({
      where: { ...callWhere, status: { in: ["FAILED", "PROVIDER_NOT_CONFIGURED"] } },
    }),
    prisma.auditLog.findMany({
      include: { user: { select: { name: true, email: true, role: true } } },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
    prisma.project.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
    prisma.user.findMany({
      where: { role: "EXECUTIVE", active: true },
      select: { id: true, name: true, managerId: true },
      orderBy: { name: "asc" },
    }),
  ]);

  // Weekly or monthly trend buckets (computed from filtered lead timestamps)
  const nowMs = Date.now();
  const bucketCount = 6;
  const bucketDays = filters.granularity === "monthly" ? 30 : 7;
  const trend = Array.from({ length: bucketCount }, (_, idx) => {
    const offset = bucketCount - 1 - idx;
    const end = nowMs - offset * bucketDays * 86_400_000;
    const start = end - bucketDays * 86_400_000;
    let leads = 0;
    let conversions = 0;
    for (const row of leadDates) {
      const t = row.createdAt.getTime();
      if (t >= start && t <= end) {
        leads++;
        if (row.stage === "CONVERTED") conversions++;
      }
    }
    const label = filters.granularity === "monthly" ? `M${idx + 1}` : `W${idx + 1}`;
    return { label, leads, conversions };
  });

  // Integration health / errors
  const llm = createLlmAdapter({ apiKey: env.LLM_API_KEY, model: env.LLM_MODEL });
  const wa = createWhatsAppAdapter({
    token: env.WHATSAPP_TOKEN,
    phoneId: env.WHATSAPP_PHONE_ID,
    twilioAccountSid: env.TWILIO_ACCOUNT_SID,
    twilioAuthToken: env.TWILIO_AUTH_TOKEN,
    twilioWhatsAppFrom: env.TWILIO_WHATSAPP_FROM,
  });
  const voice = createVoiceAdapter({ apiKey: env.VOICE_API_KEY });

  const integrationStatus = [
    {
      name: "LLM Provider",
      status: llm.isConfigured() ? "CONNECTED" : "FALLBACK_MODE",
      error: llm.isConfigured() ? null : "LLM_API_KEY not configured (using grounded DB RAG)",
    },
    {
      name: "WhatsApp Business",
      status: wa.isConfigured() ? "CONNECTED" : "NOT_CONFIGURED",
      error: wa.isConfigured() ? null : "WhatsApp credentials not configured",
    },
    {
      name: "Voice / Telephony",
      status: voice.isConfigured() ? "CONNECTED" : "NOT_CONFIGURED",
      error: voice.isConfigured() ? null : "VOICE_API_KEY not configured",
    },
    {
      name: "Redis / BullMQ",
      status: env.REDIS_URL ? "CONNECTED" : "STANDBY",
      error: env.REDIS_URL ? null : "REDIS_URL not configured",
    },
  ];

  const sourceLabels: Record<string, string> = {
    WEBSITE: "Website",
    META_ADS: "Meta Ads",
    GOOGLE_ADS: "Google Ads",
    WHATSAPP: "WhatsApp",
    IMPORT: "CSV Import",
    MANUAL: "Manual",
    REFERRAL: "Referral",
  };

  return {
    timezone: "Asia/Kolkata",
    kpis: {
      totalLeads,
      newLeads,
      qualifiedLeads,
      convertedLeads,
      lostLeads,
      availableUnits,
      totalUnits,
    },
    trend,
    leadSources: sourceGroups
      .map((g) => ({
        source: g.source,
        label: sourceLabels[g.source] ?? g.source,
        count: g._count._all,
      }))
      .sort((a, b) => b.count - a.count),
    tara: {
      callsAttempted,
      callsAnswered,
      callsFailed,
      aiCost: null as number | null, // No LLM billing data source configured -> UI displays "Not available"
    },
    system: {
      integrationStatus,
      recentAuditLogs: recentAuditLogs.map((a) => ({
        id: a.id,
        action: a.action,
        entityType: a.entityType,
        actor: a.user?.name || "System",
        role: a.user?.role || "SYSTEM",
        createdAt: a.createdAt,
      })),
    },
    filterOptions: { projects, executives },
  };
}

/* ================= SALES MANAGER DASHBOARD (/api/dashboard/manager) ================= */
export async function getManagerDashboard(user: AuthUser, filters: DashboardFilters) {
  if (user.role !== "MANAGER" && user.role !== "ADMIN") {
    throw new AppError(403, "FORBIDDEN", "Sales Manager or Admin access required.");
  }

  const teamExecutives = await prisma.user.findMany({
    where:
      user.role === "ADMIN"
        ? { role: "EXECUTIVE", active: true }
        : { role: "EXECUTIVE", active: true, managerId: user.id },
    select: { id: true, name: true, email: true },
    orderBy: { name: "asc" },
  });
  const allowedOwnerIds =
    user.role === "ADMIN" ? undefined : await getManagerTeamIds(user.id);

  const scopeWhere = await buildLeadAccessWhere(user);
  const leadWhere = buildCommonLeadWhere(scopeWhere, filters, allowedOwnerIds);
  const now = new Date();

  const [
    stageGroups,
    lostReasonGroups,
    hotLeadsWaiting,
    unassignedLeads,
    overdueFollowUps,
    visitsScheduled,
    visitsCompleted,
    projects,
  ] = await Promise.all([
    prisma.lead.groupBy({
      by: ["stage"],
      where: leadWhere,
      _count: { _all: true },
    }),
    prisma.lead.groupBy({
      by: ["lostReason"],
      where: { ...leadWhere, stage: "LOST" },
      _count: { _all: true },
    }),
    prisma.lead.findMany({
      where: {
        AND: [
          leadWhere,
          { score: { gte: 70 }, optedOut: false, stage: { notIn: ["CONVERTED", "LOST"] } },
        ],
      },
      include: {
        owner: { select: { id: true, name: true } },
        project: { select: { id: true, name: true } },
      },
      orderBy: [{ score: "desc" }, { createdAt: "desc" }],
      take: 12,
    }),
    prisma.lead.findMany({
      where: {
        AND: [
          buildCommonLeadWhere({ ownerId: null }, { ...filters, ownerId: undefined }),
          { stage: { notIn: ["CONVERTED", "LOST"] } },
        ],
      },
      include: { project: { select: { id: true, name: true } } },
      orderBy: [{ score: "desc" }, { createdAt: "desc" }],
      take: 15,
    }),
    prisma.followUp.findMany({
      where: {
        status: "PENDING",
        dueAt: { lt: now },
        ...(allowedOwnerIds ? { ownerId: { in: allowedOwnerIds } } : {}),
      },
      include: {
        owner: { select: { id: true, name: true } },
        lead: { select: { id: true, name: true, configuration: true } },
      },
      orderBy: { dueAt: "asc" },
    }),
    prisma.siteVisit.count({
      where: {
        status: { in: ["REQUESTED", "SCHEDULED", "CONFIRMED"] },
        ...(allowedOwnerIds ? { ownerId: { in: allowedOwnerIds } } : {}),
        ...(filters.projectId && filters.projectId !== "ALL" ? { projectId: filters.projectId } : {}),
      },
    }),
    prisma.siteVisit.count({
      where: {
        status: "COMPLETED",
        ...(allowedOwnerIds ? { ownerId: { in: allowedOwnerIds } } : {}),
        ...(filters.projectId && filters.projectId !== "ALL" ? { projectId: filters.projectId } : {}),
      },
    }),
    prisma.project.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);

  // Overdue follow-ups grouped by executive
  const overdueByExecMap = new Map<
    string,
    { executiveId: string; executiveName: string; count: number; items: Array<{ id: string; title: string; leadId: string; leadName: string; dueAt: Date }> }
  >();
  for (const fu of overdueFollowUps) {
    const key = fu.owner?.id ?? "unassigned";
    const entry = overdueByExecMap.get(key) ?? {
      executiveId: key,
      executiveName: fu.owner?.name ?? "Unassigned",
      count: 0,
      items: [],
    };
    entry.count++;
    entry.items.push({
      id: fu.id,
      title: fu.title,
      leadId: fu.lead.id,
      leadName: fu.lead.name,
      dueAt: fu.dueAt,
    });
    overdueByExecMap.set(key, entry);
  }

  // Per-executive table using DB counts per executive inside selected filter period
  const executiveTable = await Promise.all(
    teamExecutives.map(async (exec) => {
      const execLeadWhere = buildCommonLeadWhere({ ownerId: exec.id }, { ...filters, ownerId: undefined });
      const [assigned, contacted, converted, visits] = await Promise.all([
        prisma.lead.count({ where: execLeadWhere }),
        prisma.lead.count({
          where: { AND: [execLeadWhere, { stage: { in: CONTACTED_STAGES } }] },
        }),
        prisma.lead.count({ where: { AND: [execLeadWhere, { stage: "CONVERTED" }] } }),
        prisma.siteVisit.count({
          where: {
            ownerId: exec.id,
            ...(filters.projectId && filters.projectId !== "ALL" ? { projectId: filters.projectId } : {}),
          },
        }),
      ]);
      return {
        id: exec.id,
        name: exec.name,
        email: exec.email,
        assigned,
        contacted,
        visits,
        converted,
        conversionRate: computeConversionRate(converted, assigned),
      };
    })
  );

  return {
    timezone: "Asia/Kolkata",
    pipelineByStage: stageGroups.map((g) => ({ stage: g.stage, count: g._count._all })),
    hotLeadsWaiting: hotLeadsWaiting.map((l) => ({
      id: l.id,
      name: l.name,
      phone: l.phone,
      score: l.score,
      stage: l.stage,
      configuration: l.configuration || l.propertyType || "Property",
      budgetText: l.budgetText || "TBD",
      preferredLocation: l.preferredLocation || l.project?.name || "Hyderabad",
      ownerId: l.ownerId,
      ownerName: l.owner?.name ?? null,
    })),
    unassignedLeads: unassignedLeads.map((l) => ({
      id: l.id,
      name: l.name,
      phone: l.phone,
      score: l.score,
      source: l.source,
      configuration: l.configuration || l.propertyType || "Property",
      budgetText: l.budgetText || "TBD",
      preferredLocation: l.preferredLocation || l.project?.name || "Hyderabad",
      createdAt: l.createdAt,
    })),
    overdueByExecutive: Array.from(overdueByExecMap.values()).sort((a, b) => b.count - a.count),
    visitsSummary: {
      scheduled: visitsScheduled,
      completed: visitsCompleted,
    },
    lostReasons: lostReasonGroups.map((g) => ({
      reason: g.lostReason || "UNSPECIFIED",
      count: g._count._all,
    })),
    executiveTable,
    filterOptions: { projects, executives: teamExecutives },
  };
}

/* ================= SALES EXECUTIVE DASHBOARD (/api/dashboard/executive) ================= */
export async function getExecutiveDashboard(user: AuthUser, filters: DashboardFilters) {
  if (filters.ownerId && filters.ownerId !== "ALL" && filters.ownerId !== user.id) {
    throw new AppError(403, "FORBIDDEN", "Executives can only view their own dashboard.");
  }

  const now = new Date();
  const { start: todayStart, end: todayEnd, istDateLabel } = getIstTodayBounds(now);
  const leadWhere = buildCommonLeadWhere({ ownerId: user.id }, { ...filters, ownerId: undefined });

  const [myLeads, overdueFollowUps, todayFollowUps, overdueVisits, todayVisits, todayCalls, projects] =
    await Promise.all([
      prisma.lead.findMany({
        where: leadWhere,
        include: {
          project: { select: { id: true, name: true } },
          consents: { where: { granted: true }, select: { id: true } },
          followUps: {
            where: { status: "PENDING" },
            orderBy: { dueAt: "asc" },
            take: 1,
          },
          siteVisits: {
            where: { status: { in: ["REQUESTED", "SCHEDULED", "CONFIRMED"] } },
            orderBy: { slotAt: "asc" },
            take: 1,
          },
        },
        orderBy: [{ score: "desc" }, { updatedAt: "desc" }],
      }),
      prisma.followUp.findMany({
        where: { ownerId: user.id, status: "PENDING", dueAt: { lt: todayStart } },
        include: { lead: { select: { id: true, name: true, phone: true, configuration: true } } },
        orderBy: { dueAt: "asc" },
      }),
      prisma.followUp.findMany({
        where: { ownerId: user.id, status: "PENDING", dueAt: { gte: todayStart, lte: todayEnd } },
        include: { lead: { select: { id: true, name: true, phone: true, configuration: true } } },
        orderBy: { dueAt: "asc" },
      }),
      prisma.siteVisit.findMany({
        where: {
          ownerId: user.id,
          status: { in: ["REQUESTED", "SCHEDULED", "CONFIRMED"] },
          slotAt: { lt: todayStart },
        },
        include: {
          lead: { select: { id: true, name: true, phone: true } },
          project: { select: { id: true, name: true } },
        },
        orderBy: { slotAt: "asc" },
      }),
      prisma.siteVisit.findMany({
        where: {
          ownerId: user.id,
          status: { in: ["REQUESTED", "SCHEDULED", "CONFIRMED"] },
          slotAt: { gte: todayStart, lte: todayEnd },
        },
        include: {
          lead: { select: { id: true, name: true, phone: true } },
          project: { select: { id: true, name: true } },
        },
        orderBy: { slotAt: "asc" },
      }),
      prisma.call.findMany({
        where: {
          lead: { ownerId: user.id },
          createdAt: { gte: todayStart, lte: todayEnd },
        },
        include: { lead: { select: { id: true, name: true, phone: true } } },
        orderBy: { createdAt: "desc" },
      }),
      prisma.project.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
    ]);

  // Also include follow-ups due earlier today (past `now`) as overdue
  const overdueEarlierToday = todayFollowUps.filter((f) => f.dueAt < now);
  const upcomingTodayFollowUps = todayFollowUps.filter((f) => f.dueAt >= now);

  const overdueItems = [
    ...overdueFollowUps.map((f) => ({
      id: f.id,
      kind: "FOLLOW_UP" as const,
      title: f.title,
      dueAt: f.dueAt,
      leadId: f.lead.id,
      leadName: f.lead.name,
      channel: f.channel,
    })),
    ...overdueEarlierToday.map((f) => ({
      id: f.id,
      kind: "FOLLOW_UP" as const,
      title: f.title,
      dueAt: f.dueAt,
      leadId: f.lead.id,
      leadName: f.lead.name,
      channel: f.channel,
    })),
    ...overdueVisits.map((v) => ({
      id: v.id,
      kind: "SITE_VISIT" as const,
      title: `Overdue visit — ${v.project.name}`,
      dueAt: v.slotAt,
      leadId: v.lead.id,
      leadName: v.lead.name,
      channel: "VISIT",
    })),
  ].sort((a, b) => a.dueAt.getTime() - b.dueAt.getTime());

  const formattedLeads = myLeads.map((l) => {
    const nextVisit = l.siteVisits[0];
    const nextFu = l.followUps[0];
    const nextStep = nextVisit
      ? `Site visit on ${new Date(nextVisit.slotAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`
      : nextFu
        ? nextFu.title
        : l.stage === "CONVERTED"
          ? "Converted"
          : "Follow up with buyer";

    return {
      id: l.id,
      name: l.name,
      phone: l.phone,
      stage: l.stage,
      score: l.score,
      temperature: getLeadTemperature(l.score),
      aiSummary: l.aiSummary || "Awaiting Tara AI qualification summary.",
      budgetText: l.budgetText || "Budget TBD",
      preferredLocation: l.preferredLocation || l.project?.name || "Hyderabad",
      configuration: l.configuration || l.propertyType || "Property",
      projectId: l.projectId,
      projectName: l.project?.name ?? null,
      nextStep,
      optedOut: l.optedOut,
      hasConsent: l.consents.length > 0,
    };
  });

  const convertedCount = myLeads.filter((l) => l.stage === "CONVERTED").length;

  return {
    timezone: "Asia/Kolkata",
    todayIst: istDateLabel,
    summary: {
      assigned: myLeads.length,
      overdueCount: overdueItems.length,
      todayCount: upcomingTodayFollowUps.length + todayVisits.length + todayCalls.length,
      conversionRate: computeConversionRate(convertedCount, myLeads.length),
    },
    overdueItems,
    today: {
      calls: todayCalls.map((c) => ({
        id: c.id,
        leadId: c.lead.id,
        leadName: c.lead.name,
        status: c.status,
        outcome: c.outcome,
        createdAt: c.createdAt,
      })),
      followUps: upcomingTodayFollowUps.map((f) => ({
        id: f.id,
        title: f.title,
        dueAt: f.dueAt,
        leadId: f.lead.id,
        leadName: f.lead.name,
        channel: f.channel,
      })),
      visits: todayVisits.map((v) => ({
        id: v.id,
        leadId: v.lead.id,
        leadName: v.lead.name,
        projectName: v.project.name,
        slotAt: v.slotAt,
        status: v.status,
      })),
    },
    leads: {
      hot: formattedLeads.filter((l) => l.temperature === "Hot"),
      warm: formattedLeads.filter((l) => l.temperature === "Warm"),
      cold: formattedLeads.filter((l) => l.temperature === "Cold"),
    },
    filterOptions: { projects },
  };
}
