import { Prisma, prisma, type Lead } from "@tara/db";
import { EXECUTIVE_ROLES, maskPhone, normalizePhoneE164, parseBudgetRange, type LeadSource } from "@tara/shared";
import { logger } from "../../config.js";
import { AppError } from "../../middleware/error.js";
import { scheduleSequence } from "../automation/sequence.js";
import { notifyOwner } from "../messaging/notify.js";
import { getSetting } from "../settings/service.js";
import { scoreLead } from "./scoring.js";

export interface CaptureInput {
  name: string;
  phone: string;
  email?: string | null;
  source: LeadSource;
  projectId?: string | null;
  /** The individual property the customer asked about. */
  listing?: { id: string; referenceId: string; slug: string } | null;
  campaignId?: string | null;
  campaign?: string | null;
  landingPageId?: string | null;
  platformLeadId?: string | null;
  utmSource?: string | null;
  utmMedium?: string | null;
  utmCampaign?: string | null;
  preferredLocation?: string | null;
  propertyType?: string | null;
  configuration?: string | null;
  budgetText?: string | null;
  budgetMinPaise?: number | null;
  budgetMaxPaise?: number | null;
  timeline?: string | null;
  preferredVisitDate?: string | null;
  preferredContactTime?: string | null;
  language?: "en" | "te";
  message?: string | null;
  /** Channels the customer agreed to. Empty means no consent was recorded. */
  consentChannels: string[];
  consentSource: string;
  actor: string;
  ownerId?: string | null;
  /** Skips the per-lead notification, for imports. */
  quiet?: boolean;
}

/** Prefers executives assigned to the project, then to its area, then anyone; fewest open leads wins. */
export async function pickExecutive(projectId: string | null, locationName: string | null): Promise<string | null> {
  const execs = await prisma.user.findMany({
    where: { role: { in: [...EXECUTIVE_ROLES] }, active: true },
    select: {
      id: true,
      projectIdsJson: true,
      serviceAreasJson: true,
      _count: { select: { ownedLeads: { where: { archivedAt: null, stage: { notIn: ["CONVERTED", "LOST"] } } } } },
    },
    orderBy: { createdAt: "asc" },
  });
  const list = (raw: string) => {
    try {
      return JSON.parse(raw) as string[];
    } catch {
      return [];
    }
  };
  const byProject = projectId ? execs.filter((e) => list(e.projectIdsJson).includes(projectId)) : [];
  const area = locationName?.toLowerCase();
  const byArea = area ? execs.filter((e) => list(e.serviceAreasJson).some((a) => area.includes(a.toLowerCase()))) : [];
  const pool = byProject.length ? byProject : byArea.length ? byArea : execs;
  return [...pool].sort((a, b) => a._count.ownedLeads - b._count.ownedLeads)[0]?.id ?? null;
}

async function resolveAttribution(input: CaptureInput) {
  const page = input.landingPageId
    ? await prisma.landingPage.findFirst({ where: { OR: [{ id: input.landingPageId }, { trackingId: input.landingPageId }] } })
    : null;
  const tag = input.utmCampaign || input.campaign;
  const campaign = input.campaignId
    ? await prisma.campaign.findUnique({ where: { id: input.campaignId } })
    : page?.campaignId
      ? await prisma.campaign.findUnique({ where: { id: page.campaignId } })
      : tag
        ? await prisma.campaign.findFirst({ where: { OR: [{ utmCampaign: tag }, { externalCampaignId: tag }] } })
        : null;
  const projectId = input.projectId || page?.projectId || campaign?.projectId || null;
  const project = projectId ? await prisma.project.findUnique({ where: { id: projectId }, include: { location: true } }) : null;
  return { page, campaign, project };
}

async function flagDuplicates(lead: Lead) {
  const rules = await getSetting("duplicates");
  const or: Prisma.LeadWhereInput[] = [];
  if (rules.samePhone !== "ALLOW") or.push({ phone: lead.phone });
  if (rules.sameEmail === "REVIEW" && lead.email) or.push({ email: lead.email });
  if (or.length === 0) return 0;
  const matches = await prisma.lead.findMany({ where: { id: { not: lead.id }, archivedAt: null, OR: or }, take: 10 });
  for (const m of matches) {
    const pair = await prisma.duplicateCandidate.findFirst({
      where: { OR: [{ leadId: lead.id, matchLeadId: m.id }, { leadId: m.id, matchLeadId: lead.id }] },
    });
    if (pair) continue;
    await prisma.duplicateCandidate.create({
      data: { leadId: lead.id, matchLeadId: m.id, reason: m.phone === lead.phone ? "Same mobile number, different project" : "Same email address" },
    });
  }
  return matches.length;
}

/**
 * The single way a lead enters the CRM: website, landing page, chat, WhatsApp, ad platforms, portals,
 * imports and staff entry all go through here, so attribution, consent and duplicate rules always apply.
 */
export async function captureLead(input: CaptureInput): Promise<{ lead: Lead; merged: boolean }> {
  let phone: string;
  try {
    phone = normalizePhoneE164(input.phone);
  } catch {
    throw new AppError(400, "INVALID_PHONE", "Please enter a valid 10-digit mobile number.", {
      phone: "Enter a valid mobile number (e.g. 9876543210)",
    });
  }
  const { page, campaign, project } = await resolveAttribution(input);
  const projectId = project?.id ?? null;
  const rules = await getSetting("duplicates");
  const budget = parseBudgetRange(input.budgetText);
  const budgetMin = input.budgetMinPaise ?? budget.min ?? null;
  const budgetMax = input.budgetMaxPaise ?? budget.max ?? null;

  const existing =
    (await prisma.lead.findFirst({ where: { phone, projectId, archivedAt: null } })) ??
    (await prisma.lead.findFirst({ where: { phone, projectId } })) ??
    (rules.samePhone === "MERGE"
      ? await prisma.lead.findFirst({ where: { phone, archivedAt: null }, orderBy: { updatedAt: "desc" } })
      : // A phone-only enquiry from someone we already know is not a new person
        projectId === null
        ? await prisma.lead.findFirst({ where: { phone, archivedAt: null }, orderBy: { updatedAt: "desc" } })
        : null);

  const facts = {
    preferredLocation: input.preferredLocation || existing?.preferredLocation || null,
    propertyType: input.propertyType || existing?.propertyType || null,
    configuration: input.configuration || existing?.configuration || null,
    budgetText: input.budgetText || existing?.budgetText || null,
    budgetMinPaise: budgetMin ?? existing?.budgetMinPaise ?? null,
    budgetMaxPaise: budgetMax ?? existing?.budgetMaxPaise ?? null,
    timeline: input.timeline || existing?.timeline || null,
  };
  const score = await scoreLead({ ...facts, projectId, visitRequested: Boolean(input.preferredVisitDate) });
  // A day without a time means India's late morning; staff agree the exact time
  const asked = input.preferredVisitDate;
  const visitAt = asked ? new Date(/^\d{4}-\d{2}-\d{2}$/.test(asked) ? `${asked}T11:00:00+05:30` : asked) : null;
  const validVisit = visitAt && visitAt.getTime() > Date.now() ? visitAt : null;

  let lead: Lead;
  if (existing) {
    const reopened = existing.stage === "LOST" || existing.archivedAt !== null;
    lead = await prisma.lead.update({
      where: { id: existing.id },
      data: {
        ...facts,
        name: input.name || existing.name,
        email: input.email || existing.email,
        preferredContactTime: input.preferredContactTime || existing.preferredContactTime,
        campaignId: existing.campaignId ?? campaign?.id ?? null,
        ...(existing.scoreOverridden || score.total < existing.score
          ? {}
          : { score: score.total, scoreReason: score.reasons.join("; ") }),
        ...(reopened ? { stage: "NEW", lostReason: null, archivedAt: null, mergedIntoId: null } : {}),
      },
    });
  } else {
    const ownerId = input.ownerId ?? (await pickExecutive(projectId, project?.location.name ?? input.preferredLocation ?? null));
    try {
      lead = await prisma.lead.create({
        data: {
          ...facts,
          phone,
          name: input.name,
          email: input.email || null,
          source: input.source,
          campaign: input.campaign || input.utmCampaign || campaign?.utmCampaign || null,
          campaignId: campaign?.id ?? null,
          projectId,
          locationId: project?.locationId ?? null,
          landingPageId: page?.id ?? input.landingPageId ?? null,
          platformLeadId: input.platformLeadId || null,
          utmSource: input.utmSource || null,
          utmMedium: input.utmMedium || null,
          utmCampaign: input.utmCampaign || null,
          language: input.language ?? "en",
          preferredContactTime: input.preferredContactTime || null,
          stage: "NEW",
          score: score.total,
          scoreReason: score.reasons.join("; "),
          aiSummary: input.message || null,
          followUpRequired: true,
          ownerId,
        },
      });
    } catch (err) {
      // Two submissions of the same enquiry at once: the second one becomes a merge
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") return captureLead(input);
      throw err;
    }
    if (page) await prisma.landingPage.update({ where: { id: page.id }, data: { enquiriesCount: { increment: 1 } } });
  }

  if (input.consentChannels.length > 0) {
    await prisma.consent.createMany({
      data: input.consentChannels.map((channel) => ({ leadId: lead.id, channel, granted: true, source: input.consentSource })),
    });
  }
  await prisma.activity.create({
    data: {
      leadId: lead.id,
      type: existing ? "MERGED" : "CREATED",
      actor: input.actor,
      payloadJson: JSON.stringify({
        source: input.source,
        campaign: campaign?.name,
        landingPage: page?.slug,
        project: project?.name,
        property: input.listing?.referenceId,
        link: input.listing && `/properties/${input.listing.slug}`,
        message: input.message,
        preferredVisitDate: input.preferredVisitDate,
        ...(existing?.optedOut ? { warning: "Customer opted out earlier. Confirm before contacting." } : {}),
      }),
    },
  });

  if (validVisit) {
    const place = { projectId, listingId: input.listing?.id ?? null };
    const open = await prisma.siteVisit.findFirst({
      where: { leadId: lead.id, ...place, status: { in: ["REQUESTED", "SCHEDULED", "CONFIRMED", "RESCHEDULED"] } },
    });
    if (!open) {
      await prisma.siteVisit.create({
        data: {
          leadId: lead.id,
          ...place,
          ownerId: lead.ownerId,
          slotAt: validVisit,
          status: "REQUESTED",
          notes: input.message || "Requested with the enquiry",
        },
      });
    }
  }

  if (!existing) {
    await flagDuplicates(lead);
    if (input.consentChannels.length > 0) await scheduleSequence(lead);
  }
  if (!input.quiet) await notifyOwner(
    lead.ownerId,
    existing ? `New enquiry from an existing lead: ${lead.name}` : `New lead: ${lead.name}`,
    [project?.name, lead.configuration, lead.budgetText].filter(Boolean).join(" • ") || "Property enquiry",
    `/crm/leads/${lead.id}`
  );
  logger.info({ leadId: lead.id, phone: maskPhone(phone), merged: Boolean(existing) }, "Captured enquiry");
  return { lead, merged: Boolean(existing) };
}

/** Records an opt-out once, everywhere it matters. */
export async function optOutLead(leadId: string, actor: string, channel: string, reason: string): Promise<void> {
  await prisma.$transaction([
    prisma.lead.update({ where: { id: leadId }, data: { optedOut: true } }),
    prisma.consent.create({ data: { leadId, channel: "ALL", granted: false, source: `${channel}: ${reason}`.slice(0, 190) } }),
    prisma.followUp.updateMany({
      where: { leadId, status: "PENDING" },
      data: { status: "CANCELLED", outcome: `Stopped: customer opted out (${channel})` },
    }),
    prisma.activity.create({ data: { leadId, type: "OPT_OUT", actor, payloadJson: JSON.stringify({ channel, reason }) } }),
  ]);
}

const RELATIONS = ["consent", "activity", "conversation", "call", "followUp", "siteVisit", "sale", "holdRequest"] as const;

/** Moves everything from one lead to another and archives the emptied one. */
export async function mergeLeads(keepId: string, dropId: string, userId: string, actor: string): Promise<Lead> {
  if (keepId === dropId) throw new AppError(400, "SAME_LEAD", "Choose two different leads.");
  return prisma.$transaction(async (tx) => {
    const [keep, drop] = await Promise.all([
      tx.lead.findUnique({ where: { id: keepId } }),
      tx.lead.findUnique({ where: { id: dropId } }),
    ]);
    if (!keep || !drop) throw new AppError(404, "LEAD_NOT_FOUND", "Lead not found.");
    for (const r of RELATIONS) {
      await (tx[r] as unknown as { updateMany(a: object): Promise<unknown> }).updateMany({ where: { leadId: dropId }, data: { leadId: keepId } });
    }
    const fill = <K extends keyof Lead>(k: K) => keep[k] ?? drop[k];
    const lead = await tx.lead.update({
      where: { id: keepId },
      data: {
        email: fill("email"),
        projectId: keep.projectId, // (phone, project) is unique, so the kept lead stays on its own project
        campaignId: fill("campaignId"),
        preferredLocation: fill("preferredLocation"),
        propertyType: fill("propertyType"),
        configuration: fill("configuration"),
        budgetText: fill("budgetText"),
        budgetMinPaise: fill("budgetMinPaise"),
        budgetMaxPaise: fill("budgetMaxPaise"),
        timeline: fill("timeline"),
        financingNeed: fill("financingNeed"),
        ownerId: fill("ownerId"),
        ...(keep.scoreOverridden ? {} : { score: Math.max(keep.score, drop.score) }),
        // The more restrictive choice always wins
        optedOut: keep.optedOut || drop.optedOut,
        dndRegistered: keep.dndRegistered || drop.dndRegistered,
      },
    });
    await tx.lead.update({ where: { id: dropId }, data: { archivedAt: new Date(), mergedIntoId: keepId } });
    await tx.duplicateCandidate.updateMany({
      where: { status: "PENDING", OR: [{ leadId: dropId }, { matchLeadId: dropId }] },
      data: { status: "MERGED", resolvedById: userId, resolvedAt: new Date() },
    });
    await tx.activity.create({
      data: { leadId: keepId, type: "MERGED", actor, payloadJson: JSON.stringify({ mergedLeadId: dropId, name: drop.name }) },
    });
    await tx.auditLog.create({
      data: { userId, action: "LEADS_MERGED", entityType: "LEAD", entityId: keepId, detailJson: JSON.stringify({ mergedLeadId: dropId }) },
    });
    return lead;
  });
}
