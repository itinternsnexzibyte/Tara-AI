import { Prisma, prisma } from "@tara/db";
import {
  getTemperatureThresholds,
  leadImportRowSchema,
  normalizePhoneE164,
  parseBudgetRange,
  type createLeadSchema,
  type leadImportSchema,
  type publicEnquirySchema,
  type updateLeadSchema,
} from "@tara/shared";
import type { z } from "zod";
import { env } from "../../config.js";
import { readXlsx, parseCsv, type Cell } from "../../lib/office.js";
import type { AuthUser } from "../../middleware/auth.js";
import { AppError } from "../../middleware/error.js";
import {
  assertCanAccessLead,
  assertCanAssignOwner,
  buildLeadAccessWhere,
  getManagerTeamIds,
  isAdminRole,
  isExecutiveRole,
} from "../access/scope.js";
import { hasPermission } from "../access/permissions.js";
import { stopSequence } from "../automation/sequence.js";
import { notify } from "../messaging/notify.js";
import { scheduleCallback } from "../automation/callback.js";
import { captureLead, optOutLead } from "./capture.js";
import { scoreLead } from "./scoring.js";
import { PLACE } from "../operations/place.js";

/** What a listing enquiry adds to the lead, so staff see which property it is about. */
async function enquiryAbout(listingId: string, input: { message?: string; preferredVisitDate?: string }) {
  // A property can be sold while someone is typing. Their enquiry still matters; a draft was never public.
  const listing = await prisma.listing.findFirst({
    where: { id: listingId, status: { not: "DRAFT" } },
    include: { location: true },
  });
  if (!listing) throw new AppError(400, "LISTING_NOT_FOUND", "This property is no longer listed.");
  return {
    listing,
    projectId: listing.projectId,
    propertyType: listing.propertyType,
    preferredLocation: listing.location?.name,
    message: [
      `About ${listing.referenceId}: ${listing.title}`,
      input.preferredVisitDate && `Would like to visit on ${input.preferredVisitDate}`,
      input.message,
    ]
      .filter(Boolean)
      .join("\n"),
  };
}

/** Website and landing-page enquiry. Only the id is returned, so nobody can look people up by phone number. */
export async function ingestPublicEnquiry({ listingId, callback, ...input }: z.infer<typeof publicEnquirySchema>) {
  const about = listingId ? await enquiryAbout(listingId, input) : {};
  const { lead, merged } = await captureLead({
    ...input,
    ...about,
    consentChannels: ["ALL"],
    consentSource: callback ? "Website opening form" : input.landingPageId ? `Landing page form (${input.landingPageId})` : "Website enquiry form",
    actor: "Public Website",
  });
  const callBy = callback ? await scheduleCallback(lead, input.message) : undefined;
  return { lead: { id: lead.id, name: input.name, stage: lead.stage }, merged, callBy };
}

export interface LeadFilters {
  stage?: string;
  source?: string;
  ownerId?: string;
  projectId?: string;
  campaignId?: string;
  priority?: string;
  from?: string;
  to?: string;
  temperature?: string;
  search?: string;
  archived?: string;
}

const insensitive = env.DATABASE_URL.startsWith("postgres") ? { mode: "insensitive" as const } : {};
const contains = (q: string) => ({ contains: q, ...insensitive }) as Prisma.StringFilter;

/** A YYYY-MM-DD day in India time, as a UTC instant. */
export function istDay(day: string | undefined, endOfDay = false): Date | undefined {
  if (!day || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return undefined;
  return new Date(`${day}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}+05:30`);
}

export async function buildLeadWhere(user: AuthUser, f: LeadFilters): Promise<Prisma.LeadWhereInput> {
  const { archivedAt: _a, ...scope } = await buildLeadAccessWhere(user);
  const and: Prisma.LeadWhereInput[] = [scope, { archivedAt: f.archived === "true" ? { not: null } : null }];
  const pick = (v?: string) => (v && v !== "ALL" ? v : undefined);

  if (pick(f.stage)) and.push({ stage: f.stage });
  if (pick(f.source)) and.push({ source: f.source });
  if (pick(f.projectId)) and.push({ projectId: f.projectId });
  if (pick(f.campaignId)) and.push({ campaignId: f.campaignId });
  if (pick(f.priority)) and.push({ priority: f.priority });
  if (f.from || f.to) and.push({ createdAt: { gte: istDay(f.from), lte: istDay(f.to, true) } });
  const { hot, warm } = getTemperatureThresholds();
  const t = f.temperature?.toLowerCase();
  if (t === "hot") and.push({ score: { gte: hot } });
  else if (t === "warm") and.push({ score: { gte: warm, lt: hot } });
  else if (t === "cold") and.push({ score: { lt: warm } });

  if (pick(f.ownerId) && !isExecutiveRole(user.role)) {
    if (f.ownerId === "UNASSIGNED") and.push({ ownerId: null });
    else {
      if (!isAdminRole(user.role) && !(await getManagerTeamIds(user.id)).includes(f.ownerId!)) {
        throw new AppError(403, "FORBIDDEN", "Cannot filter by an executive outside your team.");
      }
      and.push({ ownerId: f.ownerId });
    }
  }
  const q = f.search?.trim();
  if (q) {
    const digits = q.replace(/\D/g, "");
    and.push({
      OR: [
        { name: contains(q) },
        { email: contains(q) },
        { preferredLocation: contains(q) },
        { configuration: contains(q) },
        ...(digits.length >= 4 ? [{ phone: { contains: digits } }] : []),
      ],
    });
  }
  return { AND: and };
}

export async function listLeads(user: AuthUser, filters: LeadFilters & { page: number; limit: number }) {
  const where = await buildLeadWhere(user, filters);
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
    pagination: { page: filters.page, limit: filters.limit, total, pages: Math.max(1, Math.ceil(total / filters.limit)) },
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
      siteVisits: { include: PLACE, orderBy: { slotAt: "desc" } },
      calls: { orderBy: { createdAt: "desc" } },
      conversations: { include: { messages: { orderBy: { createdAt: "asc" } } }, orderBy: { updatedAt: "desc" } },
    },
  });
  if (!lead) throw new AppError(404, "LEAD_NOT_FOUND", "Lead not found.");
  await assertCanAccessLead(user, lead);
  const [campaign, duplicates] = await Promise.all([
    lead.campaignId ? prisma.campaign.findUnique({ where: { id: lead.campaignId }, select: { id: true, name: true } }) : null,
    prisma.duplicateCandidate.count({ where: { status: "PENDING", OR: [{ leadId }, { matchLeadId: leadId }] } }),
  ]);
  return { ...lead, campaignRecord: campaign, pendingDuplicates: duplicates };
}

export async function createManualLead(user: AuthUser, input: z.infer<typeof createLeadSchema>) {
  if (input.ownerId && !isExecutiveRole(user.role)) await assertCanAssignOwner(user, input.ownerId);
  const result = await captureLead({
    ...input,
    message: input.notes,
    consentChannels: input.consentGranted ? ["ALL"] : [],
    consentSource: `Confirmed by ${user.name} when adding the lead`,
    actor: user.name,
    ownerId: isExecutiveRole(user.role) ? user.id : input.ownerId,
  });
  await prisma.auditLog.create({
    data: {
      userId: user.id,
      action: result.merged ? "LEAD_MERGED_ON_CREATE" : "LEAD_CREATED",
      entityType: "LEAD",
      entityId: result.lead.id,
    },
  });
  return result;
}

const SCORE_FIELDS = ["preferredLocation", "propertyType", "configuration", "budgetText", "timeline", "projectId"] as const;

/** Recalculates the score from what is known, unless staff set it by hand. */
export async function rescoreLead(leadId: string): Promise<void> {
  const lead = await prisma.lead.findUnique({
    where: { id: leadId },
    include: {
      _count: { select: { siteVisits: true } },
      conversations: { where: { messages: { some: { sender: { in: ["CUSTOMER", "USER"] } } } }, take: 1 },
    },
  });
  if (!lead || lead.scoreOverridden) return;
  const score = await scoreLead({ ...lead, visitRequested: lead._count.siteVisits > 0, engaged: lead.conversations.length > 0 });
  await prisma.lead.update({ where: { id: leadId }, data: { score: score.total, scoreReason: score.reasons.join("; ") } });
}

export async function updateLead(user: AuthUser, leadId: string, input: z.infer<typeof updateLeadSchema>) {
  const existing = await prisma.lead.findUnique({ where: { id: leadId } });
  if (!existing) throw new AppError(404, "LEAD_NOT_FOUND", "Lead not found.");
  await assertCanAccessLead(user, existing);

  const ownerChanged = input.ownerId !== undefined && input.ownerId !== existing.ownerId;
  if (ownerChanged) {
    if (!(await hasPermission(user.role, "leads.assign"))) {
      throw new AppError(403, "FORBIDDEN", "You do not have permission to reassign leads.");
    }
    await assertCanAssignOwner(user, input.ownerId!);
  }
  if (input.stage === "LOST" && !input.lostReason && !existing.lostReason) {
    throw new AppError(400, "LOST_REASON_REQUIRED", "Choose why this lead was lost.", { lostReason: "Required" });
  }
  if (input.optedOut === false && existing.optedOut && !input.note?.trim()) {
    throw new AppError(400, "NOTE_REQUIRED", "Write how the customer asked to be contacted again.", { note: "Required" });
  }
  const budget = input.budgetText !== undefined ? parseBudgetRange(input.budgetText) : null;
  const scoreSet = input.score !== undefined && input.score !== existing.score;
  const direct = {
    name: input.name,
    stage: input.stage,
    priority: input.priority,
    scoreReason: input.scoreReason,
    ownerId: input.ownerId,
    projectId: input.projectId,
    campaignId: input.campaignId,
    preferredLocation: input.preferredLocation,
    preferredContactTime: input.preferredContactTime,
    propertyType: input.propertyType,
    configuration: input.configuration,
    budgetText: input.budgetText,
    timeline: input.timeline,
    financingNeed: input.financingNeed,
    objections: input.objections,
    intentLevel: input.intentLevel,
    nextAction: input.nextAction,
    followUpRequired: input.followUpRequired,
    dndRegistered: input.dndRegistered,
  };

  try {
    await prisma.lead.update({
      where: { id: leadId },
      data: {
        ...direct, // undefined values are left unchanged by Prisma
        ...(input.email !== undefined ? { email: input.email || null } : {}),
        ...(input.lostReason !== undefined ? { lostReason: input.lostReason } : {}),
        ...(input.stage && input.stage !== "LOST" ? { lostReason: null } : {}),
        ...(budget ? { budgetMinPaise: budget.min ?? null, budgetMaxPaise: budget.max ?? null } : {}),
        ...(scoreSet ? { score: input.score, scoreOverridden: true, scoreReason: input.scoreReason || `Set by ${user.name}` } : {}),
        ...(input.resetScoreOverride ? { scoreOverridden: false } : {}),
        ...(input.nextFollowUpAt !== undefined
          ? { nextFollowUpAt: input.nextFollowUpAt ? new Date(input.nextFollowUpAt) : null }
          : {}),
        ...(input.optedOut === false ? { optedOut: false } : {}),
        ...(input.archived !== undefined ? { archivedAt: input.archived ? new Date() : null } : {}),
      },
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw new AppError(409, "DUPLICATE_LEAD", "This customer already has a lead for that project. Merge the two instead.");
    }
    throw err;
  }

  const log = (type: string, payload: object) =>
    prisma.activity.create({ data: { leadId, type, actor: user.name, payloadJson: JSON.stringify(payload) } });

  if (input.stage && input.stage !== existing.stage) {
    await log("STAGE_CHANGED", { from: existing.stage, to: input.stage, lostReason: input.lostReason });
    if (input.stage === "LOST" || input.stage === "CONVERTED") await stopSequence(leadId, `Stopped: lead marked ${input.stage.toLowerCase()}`);
  }
  if (ownerChanged) {
    await log("ASSIGNED", { fromOwnerId: existing.ownerId, toOwnerId: input.ownerId });
    await prisma.followUp.updateMany({ where: { leadId, status: "PENDING" }, data: { ownerId: input.ownerId } });
    if (input.ownerId) await notify([input.ownerId], `Lead assigned to you: ${existing.name}`, `Assigned by ${user.name}`, `/crm/leads/${leadId}`);
  }
  if (input.optedOut === true && !existing.optedOut) await optOutLead(leadId, user.name, "CRM", "Marked opted out by staff");
  if (input.optedOut === false && existing.optedOut) await log("OPT_IN", { note: input.note });
  if (input.archived) await stopSequence(leadId, "Stopped: lead archived");
  if (input.note?.trim()) await log("NOTE", { text: input.note.trim() });
  if (!scoreSet && (input.resetScoreOverride || SCORE_FIELDS.some((k) => input[k] !== undefined))) await rescoreLead(leadId);

  await prisma.auditLog.create({
    data: {
      userId: user.id,
      action: "LEAD_UPDATED",
      entityType: "LEAD",
      entityId: leadId,
      detailJson: JSON.stringify({ fields: Object.keys(input).filter((k) => k !== "note") }),
    },
  });
  return prisma.lead.findUniqueOrThrow({
    where: { id: leadId },
    include: {
      project: { select: { id: true, name: true, slug: true } },
      owner: { select: { id: true, name: true, email: true, role: true } },
    },
  });
}

export async function recordConsent(
  user: AuthUser,
  leadId: string,
  input: { channel: string; granted: boolean; source: string }
) {
  const lead = await prisma.lead.findUnique({ where: { id: leadId } });
  if (!lead) throw new AppError(404, "LEAD_NOT_FOUND", "Lead not found.");
  await assertCanAccessLead(user, lead);
  if (!input.granted && input.channel === "ALL") {
    await optOutLead(leadId, user.name, "CRM", input.source);
    return prisma.consent.findFirst({ where: { leadId }, orderBy: { createdAt: "desc" } });
  }
  const consent = await prisma.consent.create({ data: { leadId, ...input, source: `${input.source} (recorded by ${user.name})` } });
  await prisma.activity.create({
    data: { leadId, type: "CONSENT", actor: user.name, payloadJson: JSON.stringify(input) },
  });
  return consent;
}

/* ---------------- Import and export ---------------- */

const FIELD_HINTS: Array<[string, RegExp]> = [
  ["phone", /phone|mobile|contact.?(no|num)|whats.?app|cell/i],
  ["email", /e-?mail/i],
  ["projectName", /project|site|venture/i],
  ["preferredLocation", /location|area|city|locality/i],
  ["configuration", /config|bhk|unit.?type|requirement/i],
  ["budgetText", /budget|price/i],
  ["timeline", /timeline|when|possession/i],
  ["source", /source|channel/i],
  ["notes", /note|remark|comment|message/i],
  ["name", /name|customer|client/i],
];

/** Reads an uploaded .csv or .xlsx and suggests which column is which. */
export function parseImportFile(filename: string, buffer: Buffer) {
  let rows: string[][];
  try {
    rows = /\.xlsx$/i.test(filename) ? readXlsx(buffer) : parseCsv(buffer.toString("utf8"));
  } catch (err) {
    throw new AppError(400, "FILE_UNREADABLE", err instanceof Error ? err.message : "This file could not be read.");
  }
  const [head, ...body] = rows;
  if (!head || body.length === 0) throw new AppError(400, "FILE_EMPTY", "The file needs a header row and at least one lead.");
  if (body.length > 2000) throw new AppError(400, "TOO_MANY_ROWS", "Import at most 2,000 leads at a time.");
  const headers = head.map((h, i) => h.trim() || `Column ${i + 1}`);
  const mapping: Record<string, string> = {};
  for (const [field, pattern] of FIELD_HINTS) {
    const match = headers.find((h) => pattern.test(h) && !Object.values(mapping).includes(h));
    if (match) mapping[field] = match;
  }
  return { headers, mapping, rows: body.map((r) => headers.map((_h, i) => r[i] ?? "")) };
}

export async function importLeads(user: AuthUser, input: z.infer<typeof leadImportSchema>) {
  const projects = await prisma.project.findMany({ select: { id: true, name: true } });
  const byName = new Map(projects.map((p) => [p.name.toLowerCase(), p.id]));
  const results: Array<{ rowIndex: number; name: string; phone: string; status: "VALID" | "DUPLICATE_MERGE" | "INVALID"; error?: string }> = [];
  const seen = new Set<string>();
  const count = { created: 0, merged: 0, invalid: 0 };

  for (const [i, raw] of input.rows.entries()) {
    const cleaned = Object.fromEntries(Object.entries(raw).filter(([, v]) => v !== "" && v !== null && v !== undefined).map(([k, v]) => [k, typeof v === "number" ? String(v) : v]));
    const label = { rowIndex: i + 1, name: String(cleaned.name ?? ""), phone: String(cleaned.phone ?? "") };
    const fail = (error: string) => {
      count.invalid++;
      results.push({ ...label, status: "INVALID", error });
    };
    const parsed = leadImportRowSchema.safeParse({
      ...cleaned,
      ...(typeof cleaned.source === "string" ? { source: cleaned.source.toUpperCase().replace(/\s+/g, "_") } : {}),
    });
    if (!parsed.success) {
      const issue = parsed.error.issues[0]!;
      fail(`${issue.path.join(".")}: ${issue.message}`);
      continue;
    }
    const row = parsed.data;
    let phone: string;
    try {
      phone = normalizePhoneE164(row.phone);
    } catch {
      fail("Invalid phone number");
      continue;
    }
    const projectId = row.projectId ?? (row.projectName ? byName.get(row.projectName.toLowerCase()) : undefined);
    if (row.projectName && !projectId) {
      fail(`Project "${row.projectName}" was not found`);
      continue;
    }
    if (input.mode === "preview") {
      const key = `${phone}|${projectId ?? ""}`;
      const duplicate = seen.has(key) || Boolean(await prisma.lead.findFirst({ where: { phone, projectId: projectId ?? null }, select: { id: true } }));
      seen.add(key);
      if (duplicate) count.merged++;
      else count.created++;
      results.push({ ...label, phone, status: duplicate ? "DUPLICATE_MERGE" : "VALID" });
      continue;
    }
    try {
      const res = await captureLead({
        ...row,
        phone,
        email: row.email && /^\S+@\S+\.\S+$/.test(row.email) ? row.email : null,
        projectId,
        message: row.notes,
        consentChannels: input.consentConfirmed ? ["ALL"] : [],
        consentSource: `Import ${input.filename ?? ""} — consent confirmed by ${user.name}`,
        actor: `${user.name} (import)`,
        ownerId: isExecutiveRole(user.role) ? user.id : null,
        quiet: true,
      });
      if (res.merged) count.merged++;
      else count.created++;
      results.push({ ...label, phone, status: res.merged ? "DUPLICATE_MERGE" : "VALID" });
    } catch (err) {
      fail(err instanceof Error ? err.message : "Could not be saved");
    }
  }

  if (input.mode === "commit") {
    await prisma.importJob.create({
      data: {
        userId: user.id,
        filename: input.filename || "crm-import.csv",
        totalRows: input.rows.length,
        createdCount: count.created,
        mergedCount: count.merged,
        failedCount: count.invalid,
        failedRowsJson: JSON.stringify(results.filter((r) => r.status === "INVALID")),
        status: "COMPLETED",
      },
    });
    await prisma.auditLog.create({
      data: { userId: user.id, action: "LEADS_IMPORTED", entityType: "LEAD", detailJson: JSON.stringify({ filename: input.filename, ...count }) },
    });
  }
  return { mode: input.mode, ...count, results };
}

export async function exportLeadRows(user: AuthUser, filters: LeadFilters): Promise<Cell[][]> {
  const leads = await prisma.lead.findMany({
    where: await buildLeadWhere(user, filters),
    include: { project: { select: { name: true } }, owner: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
  });
  await prisma.auditLog.create({
    data: { userId: user.id, action: "LEADS_EXPORTED", entityType: "LEAD", detailJson: JSON.stringify({ rows: leads.length, filters }) },
  });
  return [
    ["ID", "Name", "Phone", "Email", "Source", "Campaign", "Stage", "Score", "Location", "Config", "Budget", "Timeline", "Project", "Owner", "OptedOut", "CreatedAt"],
    ...leads.map((l) => [
      l.id, l.name, l.phone, l.email, l.source, l.campaign, l.stage, l.score, l.preferredLocation, l.configuration, l.budgetText,
      l.timeline, l.project?.name, l.owner?.name, l.optedOut ? "Yes" : "No", l.createdAt.toISOString(),
    ]),
  ];
}

/* ---------------- Duplicate review ---------------- */

export async function listDuplicates(user: AuthUser) {
  const pairs = await prisma.duplicateCandidate.findMany({ where: { status: "PENDING" }, orderBy: { createdAt: "desc" }, take: 200 });
  const scope = await buildLeadAccessWhere(user);
  const leads = await prisma.lead.findMany({
    where: { AND: [scope, { id: { in: pairs.flatMap((p) => [p.leadId, p.matchLeadId]) } }] },
    include: { project: { select: { name: true } }, owner: { select: { name: true } } },
  });
  const byId = new Map(leads.map((l) => [l.id, l]));
  return pairs
    .filter((p) => byId.has(p.leadId) && byId.has(p.matchLeadId))
    .map((p) => ({ id: p.id, reason: p.reason, createdAt: p.createdAt, a: byId.get(p.leadId)!, b: byId.get(p.matchLeadId)! }));
}

/** Finds pairs that existed before duplicate checks were added. */
export async function scanDuplicates(): Promise<{ found: number }> {
  const leads = await prisma.lead.findMany({
    where: { archivedAt: null },
    select: { id: true, phone: true, email: true },
    orderBy: { createdAt: "asc" },
  });
  const known = new Set(
    (await prisma.duplicateCandidate.findMany({ select: { leadId: true, matchLeadId: true } })).map((p) => [p.leadId, p.matchLeadId].sort().join("|"))
  );
  const first = new Map<string, string>();
  const found: Prisma.DuplicateCandidateCreateManyInput[] = [];
  for (const l of leads) {
    for (const [key, reason] of [
      [`p:${l.phone}`, "Same mobile number, different project"],
      [l.email ? `e:${l.email.toLowerCase()}` : "", "Same email address"],
    ] as const) {
      if (!key) continue;
      const original = first.get(key);
      if (!original) first.set(key, l.id);
      else if (original !== l.id) {
        const pair = [original, l.id].sort().join("|");
        if (known.has(pair)) continue;
        known.add(pair);
        found.push({ leadId: l.id, matchLeadId: original, reason });
      }
    }
  }
  if (found.length > 0) await prisma.duplicateCandidate.createMany({ data: found });
  return { found: found.length };
}

export async function getDuplicatePair(user: AuthUser, id: string) {
  const pair = await prisma.duplicateCandidate.findUnique({ where: { id } });
  if (!pair || pair.status !== "PENDING") throw new AppError(404, "NOT_FOUND", "This duplicate was already handled.");
  for (const leadId of [pair.leadId, pair.matchLeadId]) {
    const lead = await prisma.lead.findUnique({ where: { id: leadId } });
    if (lead) await assertCanAccessLead(user, lead);
  }
  return pair;
}

