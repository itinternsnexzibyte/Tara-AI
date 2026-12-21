import crypto from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { createLlmAdapter } from "@tara/adapters";
import { prisma } from "@tara/db";
import {
  ADMIN_ROLES,
  ROLES,
  ROLE_LABELS,
  createHoldRequestSchema,
  createLandingPageSchema,
  createSavedViewSchema,
  createShareLinkSchema,
  formatPriceInr,
  normalizePhoneE164,
  reviewHoldRequestSchema,
} from "@tara/shared";
import { env } from "../../config.js";
import { requireAuth, requireRoles } from "../../middleware/auth.js";
import { AppError, asyncHandler } from "../../middleware/error.js";

export const extensionsRouter = Router();

/* ================= ROLES & PERMISSIONS MATRIX ================= */
extensionsRouter.get(
  "/roles",
  requireAuth,
  asyncHandler(async (_req, res) => {
    const items = ROLES.map((code) => ({
      code,
      label: ROLE_LABELS[code],
      scope: (ADMIN_ROLES as readonly string[]).includes(code)
        ? "ALL_RECORDS"
        : code === "MANAGER" || code === "MARKETING_MANAGER"
          ? "TEAM_AND_UNASSIGNED"
          : "ASSIGNED_ONLY",
    }));
    res.json({ items });
  })
);

/* ================= SAVED VIEWS ================= */
extensionsRouter.get(
  "/saved-views",
  requireAuth,
  asyncHandler(async (req, res) => {
    const items = await prisma.savedView.findMany({
      where: { userId: req.user!.id },
      orderBy: { createdAt: "desc" },
    });
    res.json({ items });
  })
);

extensionsRouter.post(
  "/saved-views",
  requireAuth,
  asyncHandler(async (req, res) => {
    const input = createSavedViewSchema.parse(req.body);
    const view = await prisma.savedView.create({
      data: {
        userId: req.user!.id,
        name: input.name,
        entity: input.entity,
        filtersJson: input.filtersJson,
      },
    });
    res.status(201).json({ view });
  })
);

extensionsRouter.delete(
  "/saved-views/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    await prisma.savedView.deleteMany({
      where: { id: String(req.params.id), userId: req.user!.id },
    });
    res.json({ deleted: true });
  })
);

/* ================= NOTIFICATIONS ================= */
extensionsRouter.get(
  "/notifications",
  requireAuth,
  asyncHandler(async (req, res) => {
    const items = await prisma.notification.findMany({
      where: { userId: req.user!.id },
      orderBy: { createdAt: "desc" },
      take: 30,
    });
    res.json({ items });
  })
);

extensionsRouter.patch(
  "/notifications/:id/read",
  requireAuth,
  asyncHandler(async (req, res) => {
    await prisma.notification.updateMany({
      where: { id: String(req.params.id), userId: req.user!.id },
      data: { readAt: new Date() },
    });
    res.json({ ok: true });
  })
);

/* ================= IMPORT JOB HISTORY & FAILED ROWS ================= */
extensionsRouter.get(
  "/import-jobs",
  requireAuth,
  requireRoles("ADMIN", "SUPER_ADMIN", "BUSINESS_OWNER", "MANAGER"),
  asyncHandler(async (_req, res) => {
    const items = await prisma.importJob.findMany({
      orderBy: { createdAt: "desc" },
      take: 30,
    });
    res.json({
      items: items.map((j) => ({
        ...j,
        failedRows: JSON.parse(j.failedRowsJson || "[]") as unknown[],
      })),
    });
  })
);

/* ================= LANDING PAGE BUILDER ================= */
extensionsRouter.get(
  "/landing-pages",
  requireAuth,
  asyncHandler(async (_req, res) => {
    const items = await prisma.landingPage.findMany({ orderBy: { createdAt: "desc" } });
    res.json({
      items: items.map((lp) => ({
        ...lp,
        images: JSON.parse(lp.imagesJson || "[]") as string[],
      })),
    });
  })
);

extensionsRouter.post(
  "/landing-pages",
  requireAuth,
  requireRoles("ADMIN", "SUPER_ADMIN", "BUSINESS_OWNER", "MANAGER", "MARKETING_MANAGER"),
  asyncHandler(async (req, res) => {
    const input = createLandingPageSchema.parse(req.body);
    const trackingId = `LP-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
    const page = await prisma.landingPage.create({
      data: {
        slug: input.slug,
        trackingId,
        title: input.title,
        subtitle: input.subtitle || null,
        projectId: input.projectId,
        videoUrl: input.videoUrl || null,
        imagesJson: JSON.stringify(input.images),
        whatsappEnabled: input.whatsappEnabled,
        active: input.active,
      },
    });
    res.status(201).json({ page });
  })
);

extensionsRouter.get(
  "/public/landing-pages/:slug",
  asyncHandler(async (req, res) => {
    const page = await prisma.landingPage.findUnique({
      where: { slug: String(req.params.slug) },
    });
    if (!page || !page.active) {
      throw new AppError(404, "LANDING_PAGE_NOT_FOUND", "Landing page not found.");
    }
    await prisma.landingPage.update({
      where: { id: page.id },
      data: { viewsCount: { increment: 1 } },
    });
    const project = await prisma.project.findUnique({
      where: { id: page.projectId },
      include: { location: true, units: { where: { status: "AVAILABLE" }, take: 12 } },
    });
    res.json({
      page: {
        ...page,
        images: JSON.parse(page.imagesJson || "[]") as string[],
      },
      project: project
        ? {
            id: project.id,
            slug: project.slug,
            name: project.name,
            location: project.location,
            address: project.address,
            approvals: project.approvalVerified ? project.approvals : "",
            approvalVerified: project.approvalVerified,
            approvalVerifiedAt: project.approvalVerifiedAt,
            amenities: JSON.parse(project.amenitiesJson || "[]") as string[],
            minPricePaise: project.minPricePaise,
            maxPricePaise: project.maxPricePaise,
            configurations: project.configurations,
            heroTheme: project.heroTheme,
            units: project.units,
          }
        : null,
    });
  })
);

/* ================= UNIT HOLD REQUESTS (EXPIRING, 1 ACTIVE PER UNIT) ================= */
async function expireOverdueHolds() {
  const overdue = await prisma.holdRequest.findMany({
    where: { status: "APPROVED", expiresAt: { lte: new Date() } },
  });
  for (const h of overdue) {
    await prisma.$transaction(async (tx) => {
      await tx.holdRequest.update({ where: { id: h.id }, data: { status: "EXPIRED" } });
      await tx.unit.updateMany({
        where: { id: h.unitId, status: "RESERVED" },
        data: { status: "AVAILABLE", version: { increment: 1 } },
      });
    });
  }
}

extensionsRouter.post(
  "/public/holds",
  asyncHandler(async (req, res) => {
    await expireOverdueHolds();
    const input = createHoldRequestSchema.parse(req.body);
    let phone: string;
    try {
      phone = normalizePhoneE164(input.requesterPhone);
    } catch {
      throw new AppError(400, "INVALID_PHONE", "Enter a valid mobile number.");
    }
    const unit = await prisma.unit.findUnique({ where: { id: input.unitId } });
    if (!unit || unit.status !== "AVAILABLE") {
      throw new AppError(409, "UNIT_UNAVAILABLE", "This unit is not available for a hold request.");
    }
    const activeHold = await prisma.holdRequest.findFirst({
      where: { unitId: input.unitId, status: { in: ["PENDING", "APPROVED"] } },
    });
    if (activeHold) {
      throw new AppError(409, "HOLD_ALREADY_ACTIVE", "A hold request is already active for this unit.");
    }
    const hold = await prisma.holdRequest.create({
      data: {
        unitId: input.unitId,
        projectId: input.projectId,
        leadId: input.leadId || null,
        requesterName: input.requesterName,
        requesterPhone: phone,
        notes: input.notes || null,
        status: "PENDING",
      },
    });
    res.status(201).json({ hold });
  })
);

extensionsRouter.get(
  "/holds",
  requireAuth,
  asyncHandler(async (_req, res) => {
    await expireOverdueHolds();
    const items = await prisma.holdRequest.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    res.json({ items });
  })
);

extensionsRouter.patch(
  "/holds/:id",
  requireAuth,
  requireRoles("ADMIN", "SUPER_ADMIN", "BUSINESS_OWNER", "MANAGER"),
  asyncHandler(async (req, res) => {
    await expireOverdueHolds();
    const input = reviewHoldRequestSchema.parse(req.body);
    const id = String(req.params.id);
    const hold = await prisma.holdRequest.findUnique({ where: { id } });
    if (!hold) throw new AppError(404, "HOLD_NOT_FOUND", "Hold request not found.");

    const updated = await prisma.$transaction(async (tx) => {
      const expiresAt =
        input.status === "APPROVED"
          ? new Date(Date.now() + input.holdHours * 3_600_000)
          : hold.expiresAt;
      const next = await tx.holdRequest.update({
        where: { id },
        data: {
          status: input.status,
          expiresAt,
          reviewedById: req.user!.id,
          reviewNote: input.reviewNote ?? null,
        },
      });
      if (input.status === "APPROVED") {
        await tx.unit.update({
          where: { id: hold.unitId },
          data: { status: "RESERVED", version: { increment: 1 } },
        });
      } else if (["REJECTED", "RELEASED", "EXPIRED"].includes(input.status)) {
        await tx.unit.updateMany({
          where: { id: hold.unitId, status: "RESERVED" },
          data: { status: "AVAILABLE", version: { increment: 1 } },
        });
      }
      return next;
    });

    res.json({ hold: updated });
  })
);

/* ================= REVOCABLE PII-FREE FAMILY SHARE LINKS ================= */
extensionsRouter.post(
  "/share-links",
  asyncHandler(async (req, res) => {
    const input = createShareLinkSchema.parse(req.body);
    const token = crypto.randomBytes(12).toString("base64url");
    const expiresAt = new Date(Date.now() + input.expiresDays * 86_400_000);
    const link = await prisma.shareLink.create({
      data: {
        token,
        projectId: input.projectId || null,
        unitIdsJson: JSON.stringify(input.unitIds),
        label: input.label || "Shortlisted homes",
        expiresAt,
      },
    });
    res.status(201).json({ link, sharePath: `/share/${link.token}` });
  })
);

extensionsRouter.get(
  "/public/share/:token",
  asyncHandler(async (req, res) => {
    const link = await prisma.shareLink.findUnique({ where: { token: String(req.params.token) } });
    if (!link || link.revoked || (link.expiresAt && link.expiresAt < new Date())) {
      throw new AppError(404, "SHARE_LINK_INVALID", "This share link has expired or been revoked.");
    }
    const unitIds = JSON.parse(link.unitIdsJson || "[]") as string[];
    const [project, units] = await Promise.all([
      link.projectId
        ? prisma.project.findUnique({
            where: { id: link.projectId },
            include: { location: true },
          })
        : null,
      unitIds.length
        ? prisma.unit.findMany({ where: { id: { in: unitIds } } })
        : link.projectId
          ? prisma.unit.findMany({ where: { projectId: link.projectId, status: "AVAILABLE" }, take: 6 })
          : [],
    ]);
    // Strictly ZERO personal data returned
    res.json({
      label: link.label,
      expiresAt: link.expiresAt,
      project: project
        ? {
            name: project.name,
            slug: project.slug,
            location: project.location.name,
            address: project.address,
            configurations: project.configurations,
            approvals: project.approvalVerified ? project.approvals : "",
            approvalVerified: project.approvalVerified,
            approvalVerifiedAt: project.approvalVerifiedAt,
            minPricePaise: project.minPricePaise,
            maxPricePaise: project.maxPricePaise,
            amenities: JSON.parse(project.amenitiesJson || "[]") as string[],
          }
        : null,
      units: units.map((u) => ({
        id: u.id,
        number: u.number,
        config: u.config,
        areaSqft: u.areaSqft,
        pricePaise: u.pricePaise,
        facing: u.facing,
        status: u.status,
      })),
    });
  })
);

extensionsRouter.patch(
  "/share-links/:id/revoke",
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const updated = await prisma.shareLink.updateMany({
      where: { OR: [{ id }, { token: id }] },
      data: { revoked: true },
    });
    if (updated.count === 0) throw new AppError(404, "NOT_FOUND", "Share link not found.");
    res.json({ revoked: true });
  })
);

/* ================= PUBLIC VISIT PASS (NO SENSITIVE PII) ================= */
extensionsRouter.get(
  "/public/visit-pass/:visitId",
  asyncHandler(async (req, res) => {
    const visit = await prisma.siteVisit.findUnique({
      where: { id: String(req.params.visitId) },
      include: {
        project: { include: { location: true } },
        owner: { select: { name: true, phone: true } },
      },
    });
    if (!visit) throw new AppError(404, "VISIT_NOT_FOUND", "Visit pass not found.");
    res.json({
      id: visit.id,
      status: visit.status,
      slotAt: visit.slotAt,
      project: {
        name: visit.project.name,
        slug: visit.project.slug,
        address: visit.project.address,
        location: visit.project.location.name,
        mapUrl: visit.project.mapUrl,
        latitude: visit.project.latitude,
        longitude: visit.project.longitude,
      },
      coordinator: visit.owner ? { name: visit.owner.name } : null,
    });
  })
);

/* ================= BUSINESS OVERVIEW, MARKETING ROI & AI AGENT INSIGHTS ================= */
extensionsRouter.get(
  "/dashboard/insights",
  requireAuth,
  requireRoles("ADMIN", "SUPER_ADMIN", "BUSINESS_OWNER", "MANAGER", "MARKETING_MANAGER"),
  asyncHandler(async (_req, res) => {
    const [
      leads,
      followUpsDue,
      visitsCount,
      campaigns,
      conversations,
      handedOffConvs,
      callsCount,
    ] = await Promise.all([
      prisma.lead.findMany({
        where: { archivedAt: null },
        select: { id: true, stage: true, source: true, campaign: true },
      }),
      prisma.followUp.count({ where: { status: "PENDING" } }),
      prisma.siteVisit.count(),
      prisma.campaign.findMany({ orderBy: { createdAt: "desc" } }),
      prisma.conversation.count(),
      prisma.conversation.count({ where: { status: "HANDED_OFF" } }),
      prisma.call.count(),
    ]);

    const countStage = (stages: string[]) => leads.filter((l) => stages.includes(l.stage)).length;

    const marketing = campaigns.map((c) => {
      const matched = leads.filter(
        (l) => (c.utmCampaign && l.campaign === c.utmCampaign) || l.source === c.channel
      );
      const qualified = matched.filter((l) =>
        ["QUALIFIED", "VISIT_SCHEDULED", "VISIT_DONE", "NEGOTIATION", "CONVERTED"].includes(l.stage)
      ).length;
      const converted = matched.filter((l) => l.stage === "CONVERTED").length;
      const spend = c.spendPaise || c.budgetPaise;
      return {
        id: c.id,
        name: c.name,
        channel: c.channel,
        leadsCount: matched.length,
        qualifiedRate: matched.length ? Math.round((qualified / matched.length) * 100) : null,
        conversionRate: matched.length ? Math.round((converted / matched.length) * 100) : null,
        spendPaise: spend > 0 ? spend : null,
        cplPaise: spend > 0 && matched.length > 0 ? Math.round(spend / matched.length) : null,
      };
    });

    res.json({
      businessOverview: {
        totalLeads: leads.length,
        newLeads: countStage(["NEW"]),
        aiEngaged: countStage(["AI_ENGAGED"]),
        qualified: countStage(["QUALIFIED", "VISIT_SCHEDULED", "VISIT_DONE", "NEGOTIATION", "CONVERTED"]),
        followUpsDue,
        visits: visitsCount,
        converted: countStage(["CONVERTED"]),
        lost: countStage(["LOST"]),
      },
      marketing,
      aiAgent: {
        conversations,
        handedOffConversations: handedOffConvs,
        escalationRate: conversations ? Math.round((handedOffConvs / conversations) * 100) : null,
        callsLogged: callsCount,
        pendingFollowUps: followUpsDue,
      },
    });
  })
);

/* ================= AI AD COPY & MULTILINGUAL TEMPLATES ================= */
const adCopySchema = z.object({
  projectId: z.string().min(1),
  language: z.enum(["en", "te"]).default("en"),
  channel: z.enum(["META_ADS", "GOOGLE_ADS", "WHATSAPP", "INSTAGRAM"]).default("META_ADS"),
});

extensionsRouter.post(
  "/marketing/ad-copy",
  requireAuth,
  requireRoles("ADMIN", "SUPER_ADMIN", "BUSINESS_OWNER", "MANAGER", "MARKETING_MANAGER"),
  asyncHandler(async (req, res) => {
    const input = adCopySchema.parse(req.body);
    const project = await prisma.project.findUnique({
      where: { id: input.projectId },
      include: { location: true },
    });
    if (!project) throw new AppError(404, "PROJECT_NOT_FOUND", "Project not found.");

    const verifiedApproval = project.approvalVerified ? project.approvals : "";
    const priceRange = `${formatPriceInr(project.minPricePaise)} – ${formatPriceInr(project.maxPricePaise)}`;
    const llm = createLlmAdapter({
      apiKey: env.LLM_API_KEY,
      baseUrl: env.LLM_BASE_URL,
      model: env.LLM_MODEL,
    });

    if (llm.isConfigured()) {
      try {
        const resLlm = await llm.complete([
          {
            role: "system",
            content: `Write one concise real estate ad copy for ${input.channel} in ${input.language === "te" ? "Telugu" : "English"}. ONLY cite the verified facts provided. Do not invent approvals.`,
          },
          {
            role: "user",
            content: JSON.stringify({
              name: project.name,
              location: project.location.name,
              configurations: project.configurations,
              priceRange,
              approvals: verifiedApproval || "Pending admin verification",
            }),
          },
        ]);
        res.json({ mode: "LLM", copy: resLlm.content });
        return;
      } catch {
        // fall through to grounded template
      }
    }

    const copy =
      input.language === "te"
        ? `${project.name} — ${project.location.name}, హైదరాబాద్. ${project.configurations} | ${priceRange}.${verifiedApproval ? ` అనుమతులు: ${verifiedApproval}.` : ""} ఈ వారాంతం సైట్ విజిట్ బుక్ చేసుకోండి!`
        : `Discover ${project.name} in ${project.location.name}, Hyderabad. ${project.configurations} starting from ${formatPriceInr(project.minPricePaise)}.${verifiedApproval ? ` Verified: ${verifiedApproval}.` : ""} Book your guided weekend site visit today.`;

    res.json({
      mode: "GROUNDED_TEMPLATE",
      note: "LLM_API_KEY not configured; generated strictly from verified DB facts.",
      copy,
    });
  })
);
