import { Router } from "express";
import { prisma } from "@tara/db";
import {
  createProjectSchema,
  createUnitSchema,
  updateProjectSchema,
  updateUnitSchema,
} from "@tara/shared";
import { optionalStaff, requireAuth } from "../../middleware/auth.js";
import { asyncHandler } from "../../middleware/error.js";
import { requirePermission } from "../access/permissions.js";
import {
  createProject,
  createUnit,
  getProjectBySlugOrId,
  getUnitHistory,
  listProjects,
  updateProject,
  updateUnit,
} from "./service.js";

export const projectsRouter = Router();

/**
 * Live real-time market & inventory stats computed directly from the database.
 */
projectsRouter.get(
  "/public/live-stats",
  asyncHandler(async (_req, res) => {
    const [projects, units, totalEnquiries, scheduledVisits] = await Promise.all([
      prisma.project.findMany({
        where: { status: { not: "ARCHIVED" } },
        include: { location: true },
      }),
      prisma.unit.findMany({ select: { status: true, pricePaise: true, projectId: true } }),
      prisma.lead.count(),
      prisma.siteVisit.count({ where: { status: { in: ["REQUESTED", "SCHEDULED", "CONFIRMED", "RESCHEDULED"] } } }),
    ]);

    const availableUnits = units.filter((u) => u.status === "AVAILABLE");
    const minPricePaise =
      availableUnits.length > 0
        ? Math.min(...availableUnits.map((u) => u.pricePaise))
        : projects.some((p) => p.minPricePaise > 0)
          ? Math.min(...projects.map((p) => p.minPricePaise).filter((price) => price > 0))
          : 0;

    const corridors = projects.map((p) => ({
      name: p.location.name,
      project: p.name,
      slug: p.slug,
      minPricePaise: p.minPricePaise,
      availableCount: availableUnits.filter((u) => u.projectId === p.id).length,
      propertyType: p.propertyType,
    }));

    res.json({
      updatedAt: new Date().toISOString(),
      activeProjects: projects.length,
      availableUnits: availableUnits.length,
      totalUnits: units.length,
      totalEnquiries,
      scheduledVisits,
      startingPricePaise: minPricePaise,
      corridors,
    });
  })
);

projectsRouter.get(
  "/projects",
  optionalStaff,
  asyncHandler(async (req, res) => {
    const maxBudget = req.query.maxBudgetPaise
      ? Number(req.query.maxBudgetPaise)
      : undefined;
    const data = await listProjects({
      staff: Boolean(req.user),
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
  optionalStaff,
  asyncHandler(async (req, res) => {
    const project = await getProjectBySlugOrId(String(req.params.slugOrId), Boolean(req.user));
    res.json({ project });
  })
);

projectsRouter.post(
  "/projects",
  requireAuth,
  requirePermission("projects.manage"),
  asyncHandler(async (req, res) => {
    const input = createProjectSchema.parse(req.body);
    const project = await createProject(input, req.user!.id);
    res.status(201).json({ project });
  })
);

projectsRouter.patch(
  "/projects/:id",
  requireAuth,
  requirePermission("projects.manage"),
  asyncHandler(async (req, res) => {
    const input = updateProjectSchema.parse(req.body);
    const project = await updateProject(String(req.params.id), input, req.user!.id);
    res.json({ project });
  })
);

projectsRouter.get(
  "/units/:id/history",
  requireAuth,
  asyncHandler(async (req, res) => {
    const items = await getUnitHistory(String(req.params.id));
    res.json({ items });
  })
);

projectsRouter.post(
  "/units",
  requireAuth,
  requirePermission("projects.manage"),
  asyncHandler(async (req, res) => {
    const input = createUnitSchema.parse(req.body);
    const unit = await createUnit(input, req.user!.id);
    res.status(201).json({ unit });
  })
);

projectsRouter.patch(
  "/units/:id",
  requireAuth,
  requirePermission("projects.manage"),
  asyncHandler(async (req, res) => {
    const input = updateUnitSchema.parse(req.body);
    const unit = await updateUnit(String(req.params.id), input, req.user!.id);
    res.json({ unit });
  })
);
