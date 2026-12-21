import { Router } from "express";
import rateLimit from "express-rate-limit";
import {
  createLeadSchema,
  leadImportSchema,
  paginationQuerySchema,
  publicEnquirySchema,
  updateLeadSchema,
} from "@tara/shared";
import { requireAuth, requireRoles } from "../../middleware/auth.js";
import { asyncHandler } from "../../middleware/error.js";
import {
  createManualLead,
  getLeadById,
  importLeads,
  ingestPublicEnquiry,
  listLeads,
  updateLead,
} from "./service.js";

const publicEnquiryLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    code: "RATE_LIMITED",
    message: "Too many enquiries from this device. Please try again in a few minutes.",
  },
});

export const leadsRouter = Router();

leadsRouter.post(
  "/public/enquiries",
  publicEnquiryLimiter,
  asyncHandler(async (req, res) => {
    const input = publicEnquirySchema.parse(req.body);
    const result = await ingestPublicEnquiry(input);
    res.status(result.merged ? 200 : 201).json(result);
  })
);

leadsRouter.get(
  "/leads",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { page, limit } = paginationQuerySchema.parse(req.query);
    const data = await listLeads(req.user!, {
      page,
      limit,
      stage: req.query.stage as string | undefined,
      source: req.query.source as string | undefined,
      ownerId: req.query.ownerId as string | undefined,
      projectId: req.query.projectId as string | undefined,
      from: req.query.from as string | undefined,
      to: req.query.to as string | undefined,
      temperature: req.query.temperature as string | undefined,
      search: req.query.search as string | undefined,
    });
    res.json(data);
  })
);

leadsRouter.post(
  "/leads",
  requireAuth,
  asyncHandler(async (req, res) => {
    const input = createLeadSchema.parse(req.body);
    const result = await createManualLead(req.user!, input);
    res.status(result.merged ? 200 : 201).json(result);
  })
);

leadsRouter.post(
  "/leads/import",
  requireAuth,
  requireRoles("ADMIN", "MANAGER"),
  asyncHandler(async (req, res) => {
    const input = leadImportSchema.parse(req.body);
    const result = await importLeads(req.user!, input);
    res.json(result);
  })
);

leadsRouter.get(
  "/leads/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const lead = await getLeadById(req.user!, String(req.params.id));
    res.json({ lead });
  })
);

leadsRouter.patch(
  "/leads/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const input = updateLeadSchema.parse(req.body);
    const lead = await updateLead(req.user!, String(req.params.id), input);
    res.json({ lead });
  })
);
