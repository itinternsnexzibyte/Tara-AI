import { Router } from "express";
import { createProjectSchema, createUnitSchema, updateUnitSchema } from "@tara/shared";
import { requireAuth, requireRoles } from "../../middleware/auth.js";
import { asyncHandler } from "../../middleware/error.js";
import {
  createProject,
  createUnit,
  getProjectBySlugOrId,
  listProjects,
  updateUnit,
} from "./service.js";

export const projectsRouter = Router();

projectsRouter.get(
  "/projects",
  asyncHandler(async (req, res) => {
    const maxBudget = req.query.maxBudgetPaise
      ? Number(req.query.maxBudgetPaise)
      : undefined;
    const data = await listProjects({
      location: req.query.location as string | undefined,
      propertyType: req.query.propertyType as string | undefined,
      status: req.query.status as string | undefined,
      maxBudgetPaise: Number.isFinite(maxBudget) ? maxBudget : undefined,
      search: req.query.search as string | undefined,
    });
    res.json(data);
  })
);

projectsRouter.get(
  "/projects/:slugOrId",
  asyncHandler(async (req, res) => {
    const project = await getProjectBySlugOrId(String(req.params.slugOrId));
    res.json({ project });
  })
);

projectsRouter.post(
  "/projects",
  requireAuth,
  requireRoles("ADMIN", "MANAGER"),
  asyncHandler(async (req, res) => {
    const input = createProjectSchema.parse(req.body);
    const project = await createProject(input, req.user!.id);
    res.status(201).json({ project });
  })
);

projectsRouter.post(
  "/units",
  requireAuth,
  requireRoles("ADMIN", "MANAGER"),
  asyncHandler(async (req, res) => {
    const input = createUnitSchema.parse(req.body);
    const unit = await createUnit(input, req.user!.id);
    res.status(201).json({ unit });
  })
);

projectsRouter.patch(
  "/units/:id",
  requireAuth,
  requireRoles("ADMIN", "MANAGER"),
  asyncHandler(async (req, res) => {
    const input = updateUnitSchema.parse(req.body);
    const unit = await updateUnit(String(req.params.id), input, req.user!.id);
    res.json({ unit });
  })
);
