import { prisma } from "@tara/db";
import type { z } from "zod";
import type { createProjectSchema, createUnitSchema, updateUnitSchema } from "@tara/shared";
import { AppError } from "../../middleware/error.js";

function serializeProject(p: {
  id: string;
  slug: string;
  name: string;
  address: string;
  propertyType: string;
  status: string;
  approvals: string;
  description: string;
  highlightsJson: string;
  amenitiesJson: string;
  minPricePaise: number;
  maxPricePaise: number;
  minAreaSqft: number;
  maxAreaSqft: number;
  configurations: string;
  brochureUrl: string | null;
  heroTheme: string;
  createdAt: Date;
  location: { id: string; name: string; city: string };
  units?: Array<{
    id: string;
    number: string;
    config: string;
    floor: number | null;
    areaSqft: number;
    pricePaise: number;
    facing: string | null;
    status: string;
  }>;
  _count?: { units: number; leads: number };
}) {
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    location: p.location,
    address: p.address,
    propertyType: p.propertyType,
    status: p.status,
    approvals: p.approvals,
    description: p.description,
    highlights: JSON.parse(p.highlightsJson || "[]") as string[],
    amenities: JSON.parse(p.amenitiesJson || "[]") as string[],
    minPricePaise: p.minPricePaise,
    maxPricePaise: p.maxPricePaise,
    minAreaSqft: p.minAreaSqft,
    maxAreaSqft: p.maxAreaSqft,
    configurations: p.configurations,
    brochureUrl: p.brochureUrl,
    heroTheme: p.heroTheme,
    createdAt: p.createdAt,
    ...(p.units ? { units: p.units } : {}),
    ...(p._count ? { counts: p._count } : {}),
  };
}

export async function listProjects(filters: {
  location?: string;
  propertyType?: string;
  status?: string;
  maxBudgetPaise?: number;
  search?: string;
}) {
  const where: Record<string, unknown> = {};
  if (filters.location && filters.location !== "ALL") {
    where.location = { name: filters.location };
  }
  if (filters.propertyType && filters.propertyType !== "ALL") {
    where.propertyType = filters.propertyType;
  }
  if (filters.status && filters.status !== "ALL") {
    where.status = filters.status;
  }
  if (filters.maxBudgetPaise) {
    where.minPricePaise = { lte: filters.maxBudgetPaise };
  }
  if (filters.search?.trim()) {
    const q = filters.search.trim();
    where.OR = [
      { name: { contains: q } },
      { address: { contains: q } },
      { configurations: { contains: q } },
    ];
  }

  const [projects, locations] = await Promise.all([
    prisma.project.findMany({
      where,
      include: {
        location: true,
        units: { orderBy: { pricePaise: "asc" } },
        _count: { select: { units: true, leads: true } },
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.location.findMany({ orderBy: { name: "asc" } }),
  ]);

  return {
    items: projects.map(serializeProject),
    locations,
  };
}

export async function getProjectBySlugOrId(slugOrId: string) {
  const project = await prisma.project.findFirst({
    where: { OR: [{ slug: slugOrId }, { id: slugOrId }] },
    include: {
      location: true,
      units: { orderBy: [{ status: "asc" }, { pricePaise: "asc" }] },
      _count: { select: { units: true, leads: true } },
    },
  });
  if (!project) {
    throw new AppError(404, "PROJECT_NOT_FOUND", "Project not found.");
  }
  return serializeProject(project);
}

export async function createProject(
  input: z.infer<typeof createProjectSchema>,
  actorUserId: string
) {
  const location = await prisma.location.upsert({
    where: { name: input.locationName },
    update: {},
    create: { name: input.locationName, city: input.city },
  });

  const project = await prisma.project.create({
    data: {
      slug: input.slug,
      name: input.name,
      locationId: location.id,
      address: input.address,
      propertyType: input.propertyType,
      status: input.status,
      approvals: input.approvals,
      description: input.description,
      highlightsJson: JSON.stringify(input.highlights),
      amenitiesJson: JSON.stringify(input.amenities),
      minPricePaise: input.minPricePaise,
      maxPricePaise: input.maxPricePaise,
      minAreaSqft: input.minAreaSqft,
      maxAreaSqft: input.maxAreaSqft,
      configurations: input.configurations,
      brochureUrl: input.brochureUrl,
      heroTheme: input.heroTheme,
    },
    include: { location: true, units: true },
  });

  await prisma.auditLog.create({
    data: {
      userId: actorUserId,
      action: "PROJECT_CREATED",
      entityType: "PROJECT",
      entityId: project.id,
      detailJson: JSON.stringify({ name: project.name }),
    },
  });

  return serializeProject(project);
}

export async function createUnit(
  input: z.infer<typeof createUnitSchema>,
  actorUserId: string
) {
  const unit = await prisma.unit.create({
    data: {
      projectId: input.projectId,
      number: input.number,
      config: input.config,
      floor: input.floor,
      areaSqft: input.areaSqft,
      pricePaise: input.pricePaise,
      facing: input.facing,
      status: input.status,
    },
  });

  await prisma.auditLog.create({
    data: {
      userId: actorUserId,
      action: "UNIT_CREATED",
      entityType: "UNIT",
      entityId: unit.id,
      detailJson: JSON.stringify({ projectId: unit.projectId, number: unit.number }),
    },
  });
  return unit;
}

export async function updateUnit(
  unitId: string,
  input: z.infer<typeof updateUnitSchema>,
  actorUserId: string
) {
  const existing = await prisma.unit.findUnique({ where: { id: unitId } });
  if (!existing) throw new AppError(404, "UNIT_NOT_FOUND", "Unit not found.");

  const updated = await prisma.unit.update({
    where: { id: unitId },
    data: {
      ...(input.status ? { status: input.status } : {}),
      ...(input.pricePaise ? { pricePaise: input.pricePaise } : {}),
      ...(input.config ? { config: input.config } : {}),
    },
  });

  await prisma.auditLog.create({
    data: {
      userId: actorUserId,
      action: "UNIT_UPDATED",
      entityType: "UNIT",
      entityId: updated.id,
      detailJson: JSON.stringify({ fromStatus: existing.status, toStatus: updated.status }),
    },
  });
  return updated;
}
