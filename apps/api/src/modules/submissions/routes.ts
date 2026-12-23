import { Router } from "express";
import { z } from "zod";
import { SUBMISSION_STATUSES, submissionSchema } from "@tara/shared";
import { optionalSession, requireAuth } from "../../middleware/auth.js";
import { asyncHandler } from "../../middleware/error.js";
import { requirePermission } from "../access/permissions.js";
import { approveSubmission, deleteSubmission, getSubmission, listSubmissions, readPhoto, rejectSubmission, submitProperty } from "./service.js";

export const submissionsRouter: Router = Router();
const review = [requireAuth, requirePermission("submissions.review")];

submissionsRouter.post("/public/submissions", optionalSession, asyncHandler(async (req, res) => {
  res.status(201).json(await submitProperty(submissionSchema.parse(req.body), req.user?.id ?? null));
}));

submissionsRouter.get("/manage/submissions", ...review, asyncHandler(async (req, res) => {
  const q = z.object({ status: z.enum(SUBMISSION_STATUSES).optional(), page: z.coerce.number().int().min(1).max(10_000).default(1) }).parse(req.query);
  res.json(await listSubmissions(q.status, q.page));
}));

submissionsRouter.get("/manage/submissions/:id", ...review, asyncHandler(async (req, res) => {
  res.json({ submission: await getSubmission(String(req.params.id)) });
}));

submissionsRouter.get("/manage/submissions/:id/photos/:index", ...review, asyncHandler(async (req, res) => {
  const { buffer, mimeType } = await readPhoto(String(req.params.id), z.coerce.number().int().min(0).parse(req.params.index));
  res.set({ "Content-Type": mimeType, "Cache-Control": "private, no-store" }).send(buffer);
}));

submissionsRouter.post("/manage/submissions/:id/approve", ...review, asyncHandler(async (req, res) => {
  const { note } = z.object({ note: z.string().trim().max(1000).optional() }).parse(req.body ?? {});
  res.json(await approveSubmission(String(req.params.id), req.user!.id, note || null));
}));

submissionsRouter.post("/manage/submissions/:id/reject", ...review, asyncHandler(async (req, res) => {
  const { note } = z.object({ note: z.string().trim().min(3, "Say why, so colleagues know").max(1000) }).parse(req.body);
  res.json({ submission: await rejectSubmission(String(req.params.id), req.user!.id, note) });
}));

submissionsRouter.delete("/manage/submissions/:id", requireAuth, requirePermission("privacy.manage"), asyncHandler(async (req, res) => {
  await deleteSubmission(String(req.params.id), req.user!.id);
  res.json({ deleted: true });
}));
