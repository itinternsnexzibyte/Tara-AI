import crypto from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { Prisma, prisma } from "@tara/db";
import {
  createCampaignSchema,
  createLandingPageSchema,
  marketingAssetSchema,
  messageTemplateSchema,
  qrSvg,
  TEMPLATE_VARIABLES,
  updateCampaignSchema,
  updateLandingPageSchema,
} from "@tara/shared";
import { env } from "../../config.js";
import { getStorage, publicWebUrl } from "../../lib/providers.js";
import { requireAuth } from "../../middleware/auth.js";
import { AppError, asyncHandler } from "../../middleware/error.js";
import { requirePermission } from "../access/permissions.js";

export const marketingRouter = Router();
const view = [requireAuth, requirePermission("campaigns.view")];
const manage = [requireAuth, requirePermission("campaigns.manage")];
const QUALIFIED = ["QUALIFIED", "VISIT_SCHEDULED", "VISIT_DONE", "NEGOTIATION", "CONVERTED"];

const audit = (userId: string, action: string, entityType: string, entityId?: string, detail: object = {}) =>
  prisma.auditLog.create({ data: { userId, action, entityType, entityId, detailJson: JSON.stringify(detail) } });

async function orConflict<T>(work: Promise<T>, message: string): Promise<T> {
  try {
    return await work;
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") throw new AppError(409, "ALREADY_EXISTS", message);
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2025") throw new AppError(404, "NOT_FOUND", "Not found.");
    throw err;
  }
}

/* ---------------- Campaigns ---------------- */

type CampaignInput = z.infer<typeof updateCampaignSchema>;
const day = (v?: string | null) => (v === undefined ? undefined : v ? new Date(`${v}T00:00:00+05:30`) : null);
const campaignData = ({ creatives, startsAt, endsAt, projectId, spendPaise, ...rest }: CampaignInput) => ({
  ...rest,
  ...(projectId !== undefined ? { projectId: projectId || null } : {}),
  ...(creatives ? { creativesJson: JSON.stringify(creatives) } : {}),
  ...(spendPaise !== undefined ? { spendPaise, spendUpdatedAt: new Date() } : {}),
  startsAt: day(startsAt),
  endsAt: day(endsAt),
});

/** Results per campaign. A lead belongs to a campaign only by link, UTM tag or platform id — never by channel alone. */
export async function campaignMetrics() {
  const [campaigns, leads, sales] = await Promise.all([
    prisma.campaign.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.lead.findMany({ where: { archivedAt: null }, select: { id: true, campaignId: true, campaign: true, utmCampaign: true, stage: true } }),
    prisma.sale.findMany({ where: { status: { not: "CANCELLED" } }, select: { leadId: true, amountPaise: true } }),
  ]);
  return campaigns.map((c) => {
    const tags = [c.utmCampaign, c.externalCampaignId].filter(Boolean);
    const own = leads.filter((l) => l.campaignId === c.id || (!l.campaignId && (tags.includes(l.utmCampaign) || tags.includes(l.campaign))));
    const ids = new Set(own.map((l) => l.id));
    const won = sales.filter((s) => ids.has(s.leadId));
    const qualified = own.filter((l) => QUALIFIED.includes(l.stage)).length;
    const revenuePaise = won.reduce((n, s) => n + s.amountPaise, 0);
    const pct = (n: number) => (own.length ? Math.round((n / own.length) * 100) : null);
    const per = (n: number) => (c.spendPaise > 0 && n > 0 ? Math.round(c.spendPaise / n) : null);
    return {
      ...c,
      creatives: JSON.parse(c.creativesJson || "[]") as string[],
      leadsCount: own.length,
      qualifiedCount: qualified,
      convertedCount: won.length,
      qualifiedRate: pct(qualified),
      conversionRate: pct(own.filter((l) => l.stage === "CONVERTED").length),
      revenuePaise,
      // Cost figures need real spend; a planned budget is not spend
      costPerLeadPaise: per(own.length),
      costPerQualifiedPaise: per(qualified),
    };
  });
}

marketingRouter.get("/campaigns", ...view, asyncHandler(async (_req, res) => {
  res.json({ items: await campaignMetrics() });
}));

marketingRouter.post("/campaigns", ...manage, asyncHandler(async (req, res) => {
  const input = createCampaignSchema.parse(req.body);
  const campaign = await prisma.campaign.create({ data: campaignData(input) as Prisma.CampaignUncheckedCreateInput });
  await audit(req.user!.id, "CAMPAIGN_CREATED", "CAMPAIGN", campaign.id, { name: campaign.name });
  res.status(201).json({ campaign });
}));

marketingRouter.patch("/campaigns/:id", ...manage, asyncHandler(async (req, res) => {
  // .partial() keeps defaults, so only fields that were really sent are changed
  const parsed = updateCampaignSchema.parse(req.body) as Record<string, unknown>;
  const input = Object.fromEntries(Object.entries(parsed).filter(([k]) => k in req.body)) as CampaignInput;
  const campaign = await orConflict(prisma.campaign.update({ where: { id: String(req.params.id) }, data: campaignData(input) }), "Already exists.");
  await audit(req.user!.id, "CAMPAIGN_UPDATED", "CAMPAIGN", campaign.id, { fields: Object.keys(input) });
  res.json({ campaign });
}));

/** Reads actual spend from Meta for campaigns that have a Meta campaign ID. */
marketingRouter.post("/campaigns/sync-spend", ...manage, asyncHandler(async (req, res) => {
  if (!env.META_ADS_ACCESS_TOKEN || !env.META_AD_ACCOUNT_ID) {
    throw new AppError(400, "NOT_CONFIGURED", "Set META_ADS_ACCESS_TOKEN and META_AD_ACCOUNT_ID to read spend from Meta, or enter spend by hand.");
  }
  const account = env.META_AD_ACCOUNT_ID.replace(/^act_/, "");
  const query = new URLSearchParams({ level: "campaign", fields: "campaign_id,spend,account_currency", date_preset: "maximum", limit: "500" });
  const r = await fetch(`https://graph.facebook.com/v21.0/act_${encodeURIComponent(account)}/insights?${query}`, {
    headers: { Authorization: `Bearer ${env.META_ADS_ACCESS_TOKEN}` },
    signal: AbortSignal.timeout(20_000),
  }).catch((e: Error) => {
    throw new AppError(502, "PROVIDER_ERROR", `Meta could not be reached: ${e.message}`);
  });
  if (!r.ok) throw new AppError(502, "PROVIDER_ERROR", `Meta refused the request (${r.status}).`);
  const rows = ((await r.json()) as { data?: Array<{ campaign_id: string; spend: string; account_currency: string }> }).data ?? [];
  const foreign = rows.find((x) => x.account_currency !== "INR");
  if (foreign) throw new AppError(400, "CURRENCY", `The Meta account reports in ${foreign.account_currency}. Only INR accounts can be synced.`);
  let updated = 0;
  for (const row of rows) {
    const done = await prisma.campaign.updateMany({
      where: { externalCampaignId: row.campaign_id },
      data: { spendPaise: Math.round(Number(row.spend) * 100), spendUpdatedAt: new Date() },
    });
    updated += done.count;
  }
  await audit(req.user!.id, "CAMPAIGN_SPEND_SYNCED", "CAMPAIGN", undefined, { updated });
  res.json({ updated, found: rows.length });
}));

marketingRouter.get("/marketing/analytics", ...view, asyncHandler(async (_req, res) => {
  const [metrics, leads, projects] = await Promise.all([
    campaignMetrics(),
    prisma.lead.findMany({ where: { archivedAt: null }, select: { projectId: true, stage: true } }),
    prisma.project.findMany({ select: { id: true, name: true, slug: true } }),
  ]);
  const projectVolume = projects.map((p) => {
    const own = leads.filter((l) => l.projectId === p.id);
    const qualified = own.filter((l) => QUALIFIED.includes(l.stage)).length;
    return { projectId: p.id, name: p.name, slug: p.slug, leads: own.length, qualified, qualifiedRate: own.length ? Math.round((qualified / own.length) * 100) : 0 };
  });
  res.json({ projectVolume, campaignMetrics: metrics });
}));

/* ---------------- Landing pages ---------------- */

const landingData = ({ images, videoUrl, campaignId, ...rest }: z.infer<typeof updateLandingPageSchema>) => ({
  ...rest,
  ...(images ? { imagesJson: JSON.stringify(images) } : {}),
  ...(videoUrl !== undefined ? { videoUrl: videoUrl || null } : {}),
  ...(campaignId !== undefined ? { campaignId: campaignId || null } : {}),
});

marketingRouter.get("/landing-pages", ...view, asyncHandler(async (_req, res) => {
  const [items, projects, campaigns] = await Promise.all([
    prisma.landingPage.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.project.findMany({ select: { id: true, name: true } }),
    prisma.campaign.findMany({ select: { id: true, name: true } }),
  ]);
  res.json({
    items: items.map((lp) => ({
      ...lp,
      images: JSON.parse(lp.imagesJson || "[]") as string[],
      url: `${publicWebUrl()}/lp/${lp.slug}`,
      projectName: projects.find((p) => p.id === lp.projectId)?.name ?? null,
      campaignName: campaigns.find((c) => c.id === lp.campaignId)?.name ?? null,
    })),
  });
}));

marketingRouter.post("/landing-pages", ...manage, asyncHandler(async (req, res) => {
  const input = createLandingPageSchema.parse(req.body);
  const page = await orConflict(
    prisma.landingPage.create({
      data: { ...landingData(input), trackingId: `LP-${crypto.randomBytes(4).toString("hex").toUpperCase()}` } as Prisma.LandingPageUncheckedCreateInput,
    }),
    "A landing page with this address already exists."
  );
  await audit(req.user!.id, "LANDING_PAGE_CREATED", "LANDING_PAGE", page.id, { slug: page.slug });
  res.status(201).json({ page });
}));

marketingRouter.patch("/landing-pages/:id", ...manage, asyncHandler(async (req, res) => {
  const parsed = updateLandingPageSchema.parse(req.body) as Record<string, unknown>;
  const input = Object.fromEntries(Object.entries(parsed).filter(([k]) => k in req.body));
  const page = await orConflict(
    prisma.landingPage.update({ where: { id: String(req.params.id) }, data: landingData(input) }),
    "A landing page with this address already exists."
  );
  await audit(req.user!.id, "LANDING_PAGE_UPDATED", "LANDING_PAGE", page.id, { fields: Object.keys(input) });
  res.json({ page });
}));

/** Scans from printed material arrive tagged as QR_CODE. */
marketingRouter.get("/landing-pages/:id/qr.svg", ...view, asyncHandler(async (req, res) => {
  const page = await prisma.landingPage.findUnique({ where: { id: String(req.params.id) } });
  if (!page) throw new AppError(404, "NOT_FOUND", "Landing page not found.");
  res.type("image/svg+xml").send(qrSvg(`${publicWebUrl()}/lp/${page.slug}?utm_source=qr`, 480));
}));

/* ---------------- Assets ---------------- */

marketingRouter.get("/marketing/assets", ...view, asyncHandler(async (_req, res) => {
  res.json({ items: await prisma.marketingAsset.findMany({ orderBy: { createdAt: "desc" }, take: 300 }) });
}));

marketingRouter.post("/marketing/assets", ...manage, asyncHandler(async (req, res) => {
  const { file, ...body } = z
    .object({ file: z.object({ mimeType: z.string(), base64Data: z.string().min(10) }).optional() })
    .passthrough()
    .parse(req.body);
  let url: string | undefined;
  if (file) {
    try {
      url = (await getStorage().uploadBuffer({ buffer: Buffer.from(file.base64Data, "base64"), mimeType: file.mimeType, folder: "marketing" })).url;
    } catch (err) {
      throw new AppError(400, "INVALID_UPLOAD", err instanceof Error ? err.message : "Upload failed");
    }
  }
  const input = marketingAssetSchema.parse(body);
  if (input.type === "COPY" ? !input.content : !(url ?? input.url)) {
    throw new AppError(400, "ASSET_EMPTY", input.type === "COPY" ? "Write the copy text." : "Add a link or upload a file.");
  }
  const asset = await prisma.marketingAsset.create({
    data: { ...input, url: url ?? input.url ?? null, projectId: input.projectId || null, campaignId: input.campaignId || null, createdById: req.user!.id },
  });
  res.status(201).json({ asset });
}));

marketingRouter.patch("/marketing/assets/:id", ...manage, asyncHandler(async (req, res) => {
  const { approved } = z.object({ approved: z.boolean() }).parse(req.body);
  const asset = await orConflict(prisma.marketingAsset.update({ where: { id: String(req.params.id) }, data: { approved } }), "");
  await audit(req.user!.id, approved ? "ASSET_APPROVED" : "ASSET_UNAPPROVED", "MARKETING_ASSET", asset.id);
  res.json({ asset });
}));

marketingRouter.delete("/marketing/assets/:id", ...manage, asyncHandler(async (req, res) => {
  const asset = await orConflict(prisma.marketingAsset.delete({ where: { id: String(req.params.id) } }), "");
  await audit(req.user!.id, "ASSET_DELETED", "MARKETING_ASSET", asset.id, { title: asset.title });
  res.json({ deleted: true });
}));

/* ---------------- Message templates ---------------- */

function checkVariables(body: string) {
  const bad = [...body.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((m) => m[1]!).filter((v) => !(TEMPLATE_VARIABLES as readonly string[]).includes(v));
  if (bad.length > 0) throw new AppError(400, "UNKNOWN_VARIABLE", `Unknown placeholder: ${bad.join(", ")}. Use ${TEMPLATE_VARIABLES.join(", ")}.`, { body: "Unknown placeholder" });
}

marketingRouter.get("/message-templates", requireAuth, asyncHandler(async (req, res) => {
  const approvedOnly = req.query.approved === "true";
  res.json({
    items: await prisma.messageTemplate.findMany({
      where: approvedOnly ? { status: "APPROVED" } : { status: { not: "ARCHIVED" } },
      orderBy: [{ channel: "asc" }, { name: "asc" }],
    }),
  });
}));

marketingRouter.post("/message-templates", requireAuth, requirePermission("templates.manage"), asyncHandler(async (req, res) => {
  const input = messageTemplateSchema.parse(req.body);
  checkVariables(input.body);
  const template = await orConflict(prisma.messageTemplate.create({ data: { ...input, createdById: req.user!.id } }), "A template with this name, channel and language already exists.");
  await audit(req.user!.id, "TEMPLATE_CREATED", "MESSAGE_TEMPLATE", template.id, { name: template.name });
  res.status(201).json({ template });
}));

marketingRouter.patch("/message-templates/:id", requireAuth, requirePermission("templates.manage"), asyncHandler(async (req, res) => {
  const { status, ...rest } = messageTemplateSchema.partial().extend({ status: z.enum(["DRAFT", "APPROVED", "ARCHIVED"]).optional() }).parse(req.body);
  const edits = Object.fromEntries(Object.entries(rest).filter(([k]) => k in req.body));
  if (rest.body) checkVariables(rest.body);
  const edited = Object.keys(edits).length > 0;
  const template = await orConflict(
    // Changed wording has to be approved again
    prisma.messageTemplate.update({ where: { id: String(req.params.id) }, data: { ...edits, ...(edited ? { status: "DRAFT" } : status ? { status } : {}) } }),
    "A template with this name, channel and language already exists."
  );
  await audit(req.user!.id, edited ? "TEMPLATE_EDITED" : `TEMPLATE_${status}`, "MESSAGE_TEMPLATE", template.id);
  res.json({ template });
}));
