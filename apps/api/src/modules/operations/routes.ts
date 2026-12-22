import { Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { createFollowUpSchema, createSiteVisitSchema, queueCallSchema, updateFollowUpSchema, updateSiteVisitSchema } from "@tara/shared";
import { env } from "../../config.js";
import { requireAuth } from "../../middleware/auth.js";
import { asyncHandler } from "../../middleware/error.js";
import { requirePermission } from "../access/permissions.js";
import {
  createFollowUp,
  createSiteVisit,
  getOverviewReport,
  listCalls,
  listFollowUps,
  listSiteVisits,
  queueOutboundCall,
  respondToVisitPass,
  updateFollowUp,
  updateSiteVisit,
} from "./service.js";

export const operationsRouter = Router();

operationsRouter.get(
  "/reports/overview",
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(await getOverviewReport(req.user!));
  })
);

operationsRouter.get(
  "/follow-ups",
  requireAuth,
  requirePermission("followups.manage"),
  asyncHandler(async (req, res) => {
    res.json({ items: await listFollowUps(req.user!, req.query.status as string | undefined) });
  })
);
operationsRouter.post(
  "/follow-ups",
  requireAuth,
  requirePermission("followups.manage"),
  asyncHandler(async (req, res) => {
    res.status(201).json({ followUp: await createFollowUp(req.user!, createFollowUpSchema.parse(req.body)) });
  })
);
operationsRouter.patch(
  "/follow-ups/:id",
  requireAuth,
  requirePermission("followups.manage"),
  asyncHandler(async (req, res) => {
    res.json({ followUp: await updateFollowUp(req.user!, String(req.params.id), updateFollowUpSchema.parse(req.body)) });
  })
);

operationsRouter.get(
  "/site-visits",
  requireAuth,
  requirePermission("visits.manage"),
  asyncHandler(async (req, res) => {
    res.json({ items: await listSiteVisits(req.user!) });
  })
);
operationsRouter.post(
  "/site-visits",
  requireAuth,
  requirePermission("visits.manage"),
  asyncHandler(async (req, res) => {
    res.status(201).json({ siteVisit: await createSiteVisit(req.user!, createSiteVisitSchema.parse(req.body)) });
  })
);
operationsRouter.patch(
  "/site-visits/:id",
  requireAuth,
  requirePermission("visits.manage"),
  asyncHandler(async (req, res) => {
    res.json({ siteVisit: await updateSiteVisit(req.user!, String(req.params.id), updateSiteVisitSchema.parse(req.body)) });
  })
);

operationsRouter.post(
  "/public/visit-pass/:visitId/respond",
  rateLimit({ windowMs: 15 * 60_000, max: env.NODE_ENV === "test" ? 5000 : 20, standardHeaders: true, legacyHeaders: false }),
  asyncHandler(async (req, res) => {
    const input = z
      .object({
        action: z.enum(["CONFIRM", "RESCHEDULE", "CANCEL"]),
        slotAt: z.string().datetime().optional(),
        note: z.string().trim().max(300).optional(),
      })
      .parse(req.body);
    res.json({ visit: await respondToVisitPass(String(req.params.visitId), input) });
  })
);

operationsRouter.get(
  "/calls",
  requireAuth,
  requirePermission("calls.view"),
  asyncHandler(async (req, res) => {
    res.json({ items: await listCalls(req.user!) });
  })
);
operationsRouter.post(
  "/calls",
  requireAuth,
  requirePermission("calls.place"),
  asyncHandler(async (req, res) => {
    res.status(201).json(await queueOutboundCall(req.user!, queueCallSchema.parse(req.body)));
  })
);
