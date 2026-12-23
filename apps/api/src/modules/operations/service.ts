import { prisma } from "@tara/db";
import {
  advanceStage,
  getTemperatureThresholds,
  type createFollowUpSchema,
  type createSiteVisitSchema,
  type updateFollowUpSchema,
  type updateSiteVisitSchema,
} from "@tara/shared";
import type { z } from "zod";
import type { AuthUser } from "../../middleware/auth.js";
import { AppError } from "../../middleware/error.js";
import {
  assertCanAccessLead,
  assertCanAccessOwned,
  assertCanAssignOwner,
  buildLeadAccessWhere,
  buildLeadRelationWhere,
  buildOwnerAccessWhere,
  isExecutiveRole,
} from "../access/scope.js";
import { istDateAt, refreshNextFollowUp } from "../automation/sequence.js";
import { rescoreLead } from "../leads/service.js";
import { notify, notifyOwner } from "../messaging/notify.js";
import { PLACE, placeName } from "./place.js";
import { placeCall } from "../messaging/service.js";

async function getLead(user: AuthUser, id: string) {
  const lead = await prisma.lead.findUnique({ where: { id } });
  if (!lead) throw new AppError(404, "LEAD_NOT_FOUND", "Lead not found.");
  await assertCanAccessLead(user, lead);
  return lead;
}

const log = (leadId: string, type: string, actor: string, payload: object) =>
  prisma.activity.create({ data: { leadId, type, actor, payloadJson: JSON.stringify(payload) } });

/** Records owned by the user or their team, plus unowned ones for managers. */
async function ownerScope(user: AuthUser) {
  const where = await buildOwnerAccessWhere(user);
  return isExecutiveRole(user.role) || !("ownerId" in where) ? where : { OR: [where, { ownerId: null }] };
}

/* ---------------- Follow-ups ---------------- */

export async function listFollowUps(user: AuthUser, status?: string) {
  return prisma.followUp.findMany({
    where: { AND: [await ownerScope(user), status && status !== "ALL" ? { status } : {}, { lead: { archivedAt: null } }] },
    include: {
      lead: { select: { id: true, name: true, phone: true, configuration: true, preferredLocation: true, optedOut: true } },
      owner: { select: { id: true, name: true } },
    },
    orderBy: { dueAt: "asc" },
    take: 1000,
  });
}

export async function createFollowUp(user: AuthUser, input: z.infer<typeof createFollowUpSchema>) {
  const lead = await getLead(user, input.leadId);
  if (lead.optedOut) throw new AppError(400, "LEAD_OPTED_OUT", "Cannot schedule follow-up for an opted-out lead.");
  if (input.ownerId && input.ownerId !== user.id) await assertCanAssignOwner(user, input.ownerId);
  const item = await prisma.followUp.create({
    data: {
      leadId: lead.id,
      ownerId: input.ownerId || lead.ownerId || user.id,
      title: input.title,
      channel: input.channel,
      dueAt: new Date(input.dueAt),
      notes: input.notes,
      priority: input.priority,
    },
  });
  await log(lead.id, "FOLLOW_UP_CREATED", user.name, { title: input.title, dueAt: input.dueAt });
  await refreshNextFollowUp(lead.id);
  return item;
}

export async function updateFollowUp(user: AuthUser, id: string, input: z.infer<typeof updateFollowUpSchema>) {
  const existing = await prisma.followUp.findUnique({ where: { id } });
  if (!existing) throw new AppError(404, "NOT_FOUND", "Follow-up not found.");
  await assertCanAccessOwned(user, existing);
  if (input.ownerId && input.ownerId !== existing.ownerId) await assertCanAssignOwner(user, input.ownerId);

  const updated = await prisma.followUp.update({
    where: { id },
    data: {
      status: input.status,
      outcome: input.outcome,
      priority: input.priority,
      notes: input.notes,
      ownerId: input.ownerId,
      ...(input.dueAt ? { dueAt: new Date(input.dueAt), remindedAt: null } : {}),
    },
  });
  if (input.status && input.status !== existing.status) {
    await log(existing.leadId, `FOLLOW_UP_${input.status}`, user.name, { title: existing.title, outcome: input.outcome });
    if (input.status === "COMPLETED") {
      const lead = await prisma.lead.findUniqueOrThrow({ where: { id: existing.leadId } });
      await prisma.lead.update({
        where: { id: lead.id },
        data: { lastContactAt: new Date(), stage: advanceStage(lead.stage, "CONTACTED") },
      });
    }
  }
  await refreshNextFollowUp(existing.leadId);
  return updated;
}

/* ---------------- Site visits ---------------- */

const ACTIVE_VISIT = ["REQUESTED", "SCHEDULED", "CONFIRMED", "RESCHEDULED"];

export async function listSiteVisits(user: AuthUser) {
  return prisma.siteVisit.findMany({
    where: { AND: [await ownerScope(user), { lead: { archivedAt: null } }] },
    include: {
      lead: { select: { id: true, name: true, phone: true, configuration: true, budgetText: true } },
      ...PLACE,
      owner: { select: { id: true, name: true } },
    },
    orderBy: { slotAt: "asc" },
    take: 1000,
  });
}

async function assertSlotFree(ownerId: string | null, slotAt: Date, exceptId?: string) {
  if (!ownerId) return;
  const clash = await prisma.siteVisit.findFirst({
    where: {
      ownerId,
      id: exceptId ? { not: exceptId } : undefined,
      status: { in: ["SCHEDULED", "CONFIRMED", "RESCHEDULED"] },
      slotAt: { gt: new Date(slotAt.getTime() - 60 * 60_000), lt: new Date(slotAt.getTime() + 60 * 60_000) },
    },
    include: { lead: { select: { name: true } } },
  });
  if (clash) {
    throw new AppError(409, "SLOT_TAKEN", `This executive already has a visit with ${clash.lead.name} within an hour of that time.`);
  }
}

async function assertPlace({ projectId, listingId }: { projectId?: string; listingId?: string }) {
  if (projectId && !(await prisma.project.findUnique({ where: { id: projectId }, select: { id: true } }))) {
    throw new AppError(400, "PROJECT_NOT_FOUND", "Project not found.", { projectId: "Project not found" });
  }
  if (listingId && !(await prisma.listing.findUnique({ where: { id: listingId }, select: { id: true } }))) {
    throw new AppError(400, "LISTING_NOT_FOUND", "Property not found.", { listingId: "Property not found" });
  }
}

export async function createSiteVisit(user: AuthUser, input: z.infer<typeof createSiteVisitSchema>) {
  const lead = await getLead(user, input.leadId);
  if (input.ownerId && input.ownerId !== user.id) await assertCanAssignOwner(user, input.ownerId);
  const ownerId = input.ownerId || lead.ownerId || user.id;
  const slotAt = new Date(input.slotAt);
  if (slotAt < new Date()) throw new AppError(400, "SLOT_IN_PAST", "Choose a future date and time.", { slotAt: "In the past" });
  await assertSlotFree(ownerId, slotAt);
  await assertPlace(input);

  const visit = await prisma.siteVisit.create({
    data: { leadId: lead.id, projectId: input.projectId, listingId: input.listingId, ownerId, slotAt, status: "SCHEDULED", notes: input.notes },
    include: { ...PLACE, lead: { select: { id: true, name: true } } },
  });
  await prisma.lead.update({ where: { id: lead.id }, data: { stage: advanceStage(lead.stage, "VISIT_SCHEDULED") } });
  await log(lead.id, "VISIT", user.name, { place: placeName(visit), slotAt: input.slotAt });
  await rescoreLead(lead.id);
  if (ownerId !== user.id) await notify([ownerId], `Site visit assigned: ${lead.name}`, placeName(visit), "/crm/site-visits");
  return visit;
}

export async function updateSiteVisit(user: AuthUser, id: string, input: z.infer<typeof updateSiteVisitSchema>) {
  const existing = await prisma.siteVisit.findUnique({ where: { id }, include: { lead: true } });
  if (!existing) throw new AppError(404, "NOT_FOUND", "Site visit not found.");
  await assertCanAccessOwned(user, existing);
  if (input.ownerId && input.ownerId !== existing.ownerId) await assertCanAssignOwner(user, input.ownerId);

  const newSlot = input.slotAt && new Date(input.slotAt).getTime() !== existing.slotAt.getTime() ? new Date(input.slotAt) : null;
  let status = input.status ?? existing.status;
  if (newSlot && (!input.status || input.status === "RESCHEDULED")) status = "RESCHEDULED";
  if (input.status === "RESCHEDULED" && !newSlot) {
    throw new AppError(400, "SLOT_REQUIRED", "Choose the new date and time.", { slotAt: "Required" });
  }
  if (status !== existing.status && !ACTIVE_VISIT.includes(existing.status) && ACTIVE_VISIT.includes(status) && !newSlot) {
    throw new AppError(400, "VISIT_CLOSED", "This visit is closed. Schedule a new one.");
  }
  await assertPlace(input);
  // Choosing a new place replaces the old one, so a visit never points at two
  const place = input.projectId || input.listingId ? { projectId: input.projectId ?? null, listingId: input.listingId ?? null } : {};
  const hasPlace = Object.keys(place).length > 0 || existing.projectId || existing.listingId;
  if (!hasPlace && status !== existing.status && ["SCHEDULED", "CONFIRMED", "RESCHEDULED"].includes(status)) {
    throw new AppError(400, "PLACE_REQUIRED", "Choose what the customer will visit first.", { projectId: "Required" });
  }
  if (status === "COMPLETED" && !(input.outcome ?? existing.outcome)?.trim()) {
    throw new AppError(400, "OUTCOME_REQUIRED", "Write what happened on the visit.", { outcome: "Required" });
  }
  if (status === "CANCELLED" && !(input.cancelReason ?? existing.cancelReason)?.trim()) {
    throw new AppError(400, "REASON_REQUIRED", "Say why the visit was cancelled.", { cancelReason: "Required" });
  }
  if (newSlot && newSlot < new Date()) throw new AppError(400, "SLOT_IN_PAST", "Choose a future date and time.", { slotAt: "In the past" });
  if (["SCHEDULED", "CONFIRMED", "RESCHEDULED"].includes(status) && (newSlot || input.ownerId || status !== existing.status)) {
    await assertSlotFree(input.ownerId ?? existing.ownerId, newSlot ?? existing.slotAt, id);
  }

  const updated = await prisma.siteVisit.update({
    where: { id },
    data: {
      status,
      ...place,
      outcome: input.outcome,
      feedback: input.feedback,
      ownerId: input.ownerId,
      cancelReason: input.cancelReason,
      customerRating: input.customerRating,
      executiveRemarks: input.executiveRemarks,
      ...(newSlot ? { slotAt: newSlot, previousSlotAt: existing.slotAt, reminderSentAt: null, confirmedAt: null } : {}),
      ...(status === "CONFIRMED" && existing.status !== "CONFIRMED" ? { confirmedAt: new Date() } : {}),
    },
  });

  if (status !== existing.status || newSlot) {
    await log(existing.leadId, "VISIT", user.name, { visitId: id, from: existing.status, status, slotAt: updated.slotAt, reason: input.cancelReason, outcome: input.outcome });
    const target =
      status === "COMPLETED" ? "VISIT_DONE" : ["SCHEDULED", "CONFIRMED", "RESCHEDULED"].includes(status) ? "VISIT_SCHEDULED" : null;
    if (target) await prisma.lead.update({ where: { id: existing.leadId }, data: { stage: advanceStage(existing.lead.stage, target) } });
    if (status === "COMPLETED" || status === "NO_SHOW") {
      const done = status === "COMPLETED";
      await prisma.followUp.create({
        data: {
          leadId: existing.leadId,
          ownerId: updated.ownerId,
          title: done ? `Follow up after site visit — ${existing.lead.name}` : `Rebook missed site visit — ${existing.lead.name}`,
          channel: "VOICE",
          priority: "HIGH",
          dueAt: istDateAt(1, "11:00"),
        },
      });
      await refreshNextFollowUp(existing.leadId);
    }
  }
  if (input.ownerId && input.ownerId !== existing.ownerId) {
    await notify([input.ownerId], `Site visit assigned: ${existing.lead.name}`, "Open Site visits for details", "/crm/site-visits");
  }
  return updated;
}

/** The customer's answer from their visit pass link. */
export async function respondToVisitPass(id: string, input: { action: "CONFIRM" | "RESCHEDULE" | "CANCEL"; slotAt?: string; note?: string }) {
  const visit = await prisma.siteVisit.findUnique({ where: { id }, include: { lead: true } });
  if (!visit) throw new AppError(404, "VISIT_NOT_FOUND", "Visit pass not found.");
  if (!ACTIVE_VISIT.includes(visit.status)) throw new AppError(409, "VISIT_CLOSED", "This visit is already closed.");
  if (visit.slotAt < new Date()) throw new AppError(409, "VISIT_PAST", "This visit time has already passed.");
  if (input.action === "CONFIRM" && visit.status === "REQUESTED") {
    throw new AppError(409, "AWAITING_TEAM", "Our team is still confirming this time. You will hear from us soon.");
  }
  const slot = input.slotAt ? new Date(input.slotAt) : null;
  if (input.action === "RESCHEDULE" && (!slot || slot < new Date())) {
    throw new AppError(400, "SLOT_REQUIRED", "Choose a new future date and time.", { slotAt: "Required" });
  }
  const updated = await prisma.siteVisit.update({
    where: { id },
    data:
      input.action === "CONFIRM"
        ? { status: "CONFIRMED", confirmedAt: new Date() }
        : input.action === "CANCEL"
          ? { status: "CANCELLED", cancelReason: input.note || "Cancelled by the customer" }
          : { status: "REQUESTED", slotAt: slot!, previousSlotAt: visit.slotAt, reminderSentAt: null, confirmedAt: null },
  });
  const verb = { CONFIRM: "confirmed", RESCHEDULE: "asked to move", CANCEL: "cancelled" }[input.action];
  await log(visit.leadId, "VISIT", "Customer (visit pass)", { visitId: id, action: input.action, slotAt: updated.slotAt, note: input.note });
  await notifyOwner(visit.ownerId, `${visit.lead.name} ${verb} their site visit`, input.note || updated.slotAt.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }), "/crm/site-visits");
  return { id: updated.id, status: updated.status, slotAt: updated.slotAt };
}

/* ---------------- Calls ---------------- */

export async function queueOutboundCall(user: AuthUser, input: { leadId: string; language: "en" | "te" }) {
  await getLead(user, input.leadId);
  return placeCall({ ...input, actor: user.name });
}

export async function listCalls(user: AuthUser) {
  return prisma.call.findMany({
    where: await buildLeadRelationWhere(user),
    include: {
      lead: { select: { id: true, name: true, phone: true, configuration: true, preferredLocation: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
}

/* ---------------- Overview report ---------------- */

const QUALIFIED_STAGES = ["QUALIFIED", "VISIT_SCHEDULED", "VISIT_DONE", "NEGOTIATION", "CONVERTED"];
const SOURCE_LABELS: Record<string, string> = {
  META_ADS: "Meta ads", WEBSITE: "Website", LANDING_PAGE: "Landing page", WHATSAPP: "WhatsApp", IMPORT: "Import",
  GOOGLE_ADS: "Google ads", MANUAL: "Manual", REFERRAL: "Referral", PROPERTY_PORTAL: "Property portal",
  ORGANIC_SOCIAL: "Organic social", QR_CODE: "QR code", PHONE_CALL: "Phone call",
};

export async function getOverviewReport(user: AuthUser) {
  const leadWhere = await buildLeadAccessWhere(user);
  const ownerWhere = await ownerScope(user);
  const [leads, siteVisits, units, pendingFollowUps] = await Promise.all([
    prisma.lead.findMany({ where: leadWhere, include: { project: { select: { name: true } } }, orderBy: { createdAt: "desc" } }),
    prisma.siteVisit.count({ where: ownerWhere }),
    prisma.unit.findMany({ select: { status: true } }),
    prisma.followUp.count({ where: { AND: [ownerWhere, { status: "PENDING" }] } }),
  ]);

  const now = Date.now();
  const leadsPerWeek = Array.from({ length: 6 }, (_, idx) => {
    const end = now - (5 - idx) * 7 * 86_400_000;
    const start = end - 7 * 86_400_000;
    return { week: `W${idx + 1}`, leads: leads.filter((l) => l.createdAt.getTime() > start && l.createdAt.getTime() <= end).length };
  });
  const bySource = new Map<string, number>();
  for (const l of leads) bySource.set(l.source, (bySource.get(l.source) ?? 0) + 1);
  const { hot } = getTemperatureThresholds();

  return {
    kpis: {
      totalLeads: leads.length,
      qualifiedLeads: leads.filter((l) => QUALIFIED_STAGES.includes(l.stage)).length,
      siteVisits,
      convertedLeads: leads.filter((l) => l.stage === "CONVERTED").length,
      availableUnits: units.filter((u) => u.status === "AVAILABLE").length,
      totalUnits: units.length,
      pendingFollowUps,
    },
    leadsPerWeek,
    leadSources: [...bySource].map(([source, count]) => ({ source, label: SOURCE_LABELS[source] ?? source, count })).sort((a, b) => b.count - a.count),
    hotLeadsWaiting: leads
      .filter((l) => l.score >= hot && !l.optedOut && !["CONVERTED", "LOST"].includes(l.stage))
      .slice(0, 6)
      .map((l) => ({
        id: l.id,
        name: l.name,
        configuration: l.configuration || l.propertyType || "Property",
        budgetText: l.budgetText || "Budget not shared",
        preferredLocation: l.preferredLocation || l.project?.name || "Not shared",
        score: l.score,
        stage: l.stage,
      })),
  };
}
