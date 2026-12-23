import { Router, type Request } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { prisma } from "@tara/db";
import { createLeadSchema, leadImportSchema, paginationQuerySchema, publicEnquirySchema, updateLeadSchema } from "@tara/shared";
import { env } from "../../config.js";
import { writeCsv, writeXlsx } from "../../lib/office.js";
import { requireAuth } from "../../middleware/auth.js";
import { AppError, asyncHandler } from "../../middleware/error.js";
import { requirePermission } from "../access/permissions.js";
import { getSetting } from "../settings/service.js";
import { mergeLeads } from "./capture.js";
import {
  createManualLead,
  exportLeadRows,
  getDuplicatePair,
  getLeadById,
  importLeads,
  ingestPublicEnquiry,
  listDuplicates,
  listLeads,
  parseImportFile,
  recordConsent,
  scanDuplicates,
  updateLead,
  type LeadFilters,
} from "./service.js";

const publicEnquiryLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.NODE_ENV === "test" ? 5000 : 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { code: "RATE_LIMITED", message: "Too many enquiries from this device. Please try again in a few minutes." },
});

const FILTER_KEYS = ["stage", "source", "ownerId", "projectId", "campaignId", "priority", "from", "to", "temperature", "search", "archived"] as const;
function readFilters(req: Request): LeadFilters {
  return Object.fromEntries(FILTER_KEYS.flatMap((k) => (typeof req.query[k] === "string" ? [[k, req.query[k]]] : [])));
}

export const leadsRouter = Router();

leadsRouter.post(
  "/public/enquiries",
  publicEnquiryLimiter,
  asyncHandler(async (req, res) => {
    const result = await ingestPublicEnquiry(publicEnquirySchema.parse(req.body));
    res.status(result.merged ? 200 : 201).json(result);
  })
);

/** What the opening form says, and whether it is on. */
leadsRouter.get("/public/welcome", asyncHandler(async (_req, res) => {
  res.json(await getSetting("welcome"));
}));

leadsRouter.get(
  "/leads",
  requireAuth,
  requirePermission("leads.view"),
  asyncHandler(async (req, res) => {
    res.json(await listLeads(req.user!, { ...paginationQuerySchema.parse(req.query), ...readFilters(req) }));
  })
);

leadsRouter.post(
  "/leads",
  requireAuth,
  requirePermission("leads.create"),
  asyncHandler(async (req, res) => {
    const result = await createManualLead(req.user!, createLeadSchema.parse(req.body));
    res.status(result.merged ? 200 : 201).json(result);
  })
);

leadsRouter.post(
  "/leads/import/parse",
  requireAuth,
  requirePermission("leads.import"),
  asyncHandler(async (req, res) => {
    const { filename, base64Data } = z
      .object({ filename: z.string().trim().min(1).max(200), base64Data: z.string().min(4) })
      .parse(req.body);
    if (!/\.(csv|xlsx)$/i.test(filename)) throw new AppError(400, "FILE_TYPE", "Choose a .csv or .xlsx file.");
    res.json(parseImportFile(filename, Buffer.from(base64Data, "base64")));
  })
);

leadsRouter.post(
  "/leads/import",
  requireAuth,
  requirePermission("leads.import"),
  asyncHandler(async (req, res) => {
    res.json(await importLeads(req.user!, leadImportSchema.parse(req.body)));
  })
);

leadsRouter.get(
  "/reports/export",
  requireAuth,
  requirePermission("leads.export"),
  asyncHandler(async (req, res) => {
    const rows = await exportLeadRows(req.user!, readFilters(req));
    if (req.query.format === "xlsx") {
      res.type("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet").attachment("tara-leads-report.xlsx").send(writeXlsx(rows, "Leads"));
      return;
    }
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", 'attachment; filename="tara-leads-report.csv"');
    res.send(writeCsv(rows));
  })
);

leadsRouter.get(
  "/leads/duplicates",
  requireAuth,
  requirePermission("leads.merge"),
  asyncHandler(async (req, res) => {
    res.json({ items: await listDuplicates(req.user!) });
  })
);

leadsRouter.post(
  "/leads/duplicates/scan",
  requireAuth,
  requirePermission("leads.merge"),
  asyncHandler(async (_req, res) => {
    res.json(await scanDuplicates());
  })
);

leadsRouter.post(
  "/leads/duplicates/:id/merge",
  requireAuth,
  requirePermission("leads.merge"),
  asyncHandler(async (req, res) => {
    const { keepLeadId } = z.object({ keepLeadId: z.string().min(1) }).parse(req.body);
    const pair = await getDuplicatePair(req.user!, String(req.params.id));
    if (![pair.leadId, pair.matchLeadId].includes(keepLeadId)) throw new AppError(400, "INVALID_CHOICE", "Choose one of the two leads.");
    const dropId = keepLeadId === pair.leadId ? pair.matchLeadId : pair.leadId;
    res.json({ lead: await mergeLeads(keepLeadId, dropId, req.user!.id, req.user!.name) });
  })
);

leadsRouter.post(
  "/leads/duplicates/:id/dismiss",
  requireAuth,
  requirePermission("leads.merge"),
  asyncHandler(async (req, res) => {
    const pair = await getDuplicatePair(req.user!, String(req.params.id));
    await prisma.duplicateCandidate.update({
      where: { id: pair.id },
      data: { status: "DISMISSED", resolvedById: req.user!.id, resolvedAt: new Date() },
    });
    res.json({ ok: true });
  })
);

leadsRouter.get(
  "/leads/:id",
  requireAuth,
  requirePermission("leads.view"),
  asyncHandler(async (req, res) => {
    res.json({ lead: await getLeadById(req.user!, String(req.params.id)) });
  })
);

leadsRouter.patch(
  "/leads/:id",
  requireAuth,
  requirePermission("leads.edit"),
  asyncHandler(async (req, res) => {
    res.json({ lead: await updateLead(req.user!, String(req.params.id), updateLeadSchema.parse(req.body)) });
  })
);

leadsRouter.post(
  "/leads/:id/consents",
  requireAuth,
  requirePermission("leads.edit"),
  asyncHandler(async (req, res) => {
    const input = z
      .object({
        channel: z.enum(["ALL", "WHATSAPP", "SMS", "VOICE", "EMAIL"]),
        granted: z.boolean(),
        source: z.string().trim().min(3, "Say how the customer agreed").max(150),
      })
      .parse(req.body);
    res.status(201).json({ consent: await recordConsent(req.user!, String(req.params.id), input) });
  })
);
