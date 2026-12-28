import { prisma } from "@tara/db";
import type { z } from "zod";
import type {
  createProjectSchema,
  createUnitSchema,
  updateProjectSchema,
  updateUnitSchema,
} from "@tara/shared";
import { env } from "../../config.js";
import { AppError } from "../../middleware/error.js";

/** Postgres matches case exactly unless told otherwise; SQLite already ignores case. */
const insensitive = env.DATABASE_URL.startsWith("postgres") ? { mode: "insensitive" } : {};

function safeParseArray(raw?: string | null): string[] {
  try {
    const parsed = JSON.parse(raw || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function serializeProject(p: {
  id: string;
  slug: string;
  name: string;
  address: string;
  propertyType: string;
  status: string;
  approvals: string;
  approvalVerified: boolean;
  approvalVerifiedAt: Date | null;
  developer: string | null;
  mapUrl: string | null;
  latitude: number | null;
  longitude: number | null;
  totalAreaText: string | null;
  description: string;
  highlightsJson: string;
  amenitiesJson: string;
  imagesJson: string;
  videosJson: string;
  floorPlansJson: string;
  connectivityJson: string;
  approvedDocsJson: string;
  minPricePaise: number;
  maxPricePaise: number;
  minAreaSqft: number;
  maxAreaSqft: number;
  configurations: string;
  brochureUrl: string | null;
  heroTheme: string;
  createdAt: Date;
  updatedAt: Date;
  location: { id: string; name: string; city: string };
  units?: Array<{
    id: string;
    number: string;
    config: string;
    floor: number | null;
    areaSqft: number;
    builtUpAreaSqft: number | null;
    carpetAreaSqft: number | null;
    pricePaise: number;
    facing: string | null;
    floorPlanUrl: string | null;
    notes: string | null;
    version: number;
    status: string;
  }>;
  _count?: { units: number; leads: number };
}, staff = false) {
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    location: p.location,
    address: p.address,
    propertyType: p.propertyType,
    status: p.status,
    approvals: p.approvalVerified ? p.approvals : "",
    // Unverified approval text, internal notes and lead counts are for staff only
    ...(staff ? { rawApprovals: p.approvals } : {}),
    approvalVerified: p.approvalVerified,
    approvalVerifiedAt: p.approvalVerifiedAt,
    developer: p.developer,
    mapUrl: p.mapUrl,
    latitude: p.latitude,
    longitude: p.longitude,
    totalAreaText: p.totalAreaText,
    description: p.description,
    highlights: safeParseArray(p.highlightsJson),
    amenities: safeParseArray(p.amenitiesJson),
    images: safeParseArray(p.imagesJson),
    videos: safeParseArray(p.videosJson),
    floorPlans: safeParseArray(p.floorPlansJson),
    connectivity: safeParseArray(p.connectivityJson),
    approvedDocs: p.approvalVerified ? safeParseArray(p.approvedDocsJson) : [],
    minPricePaise: p.minPricePaise,
    maxPricePaise: p.maxPricePaise,
    minAreaSqft: p.minAreaSqft,
    maxAreaSqft: p.maxAreaSqft,
    configurations: p.configurations,
    brochureUrl: p.brochureUrl,
    heroTheme: p.heroTheme,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
    ...(p.units ? { units: staff ? p.units : p.units.map((u) => ({ ...u, notes: null })) } : {}),
    ...(p._count ? { counts: staff ? p._count : { units: p._count.units } } : {}),
  };
}

export async function listProjects(filters: {
  staff?: boolean;
  location?: string;
  propertyType?: string;
  status?: string;
  maxBudgetPaise?: number;
  search?: string;
}) {
  const where: Record<string, unknown> = filters.staff ? {} : { status: { not: "ARCHIVED" } };
  if (filters.location && filters.location !== "ALL") {
    where.location = { name: filters.location };
  }
  if (filters.propertyType && filters.propertyType !== "ALL") {
    where.propertyType = filters.propertyType;
  }
  if (filters.status && filters.status !== "ALL" && (filters.staff || filters.status !== "ARCHIVED")) {
    where.status = filters.status;
  }
  if (filters.maxBudgetPaise) {
    where.minPricePaise = { gt: 0, lte: filters.maxBudgetPaise };
  }
  if (filters.search?.trim()) {
    const q = filters.search.trim();
    where.OR = [
      { name: { contains: q, ...insensitive } },
      { developer: { contains: q, ...insensitive } },
      { address: { contains: q, ...insensitive } },
      { configurations: { contains: q, ...insensitive } },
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
    // Leave out areas that exist only because an individual listing uses them
    prisma.location.findMany({
      where: { OR: [{ projects: { some: {} } }, { listings: { none: {} } }] },
      orderBy: { name: "asc" },
    }),
  ]);

  return {
    items: projects.map((p) => serializeProject(p, filters.staff)),
    locations,
  };
}

export async function getProjectBySlugOrId(slugOrId: string, staff = false) {
  const project = await prisma.project.findFirst({
    where: { OR: [{ slug: slugOrId }, { id: slugOrId }] },
    include: {
      location: true,
      units: { orderBy: [{ status: "asc" }, { pricePaise: "asc" }] },
      _count: { select: { units: true, leads: true } },
    },
  });
  if (!project || (!staff && project.status === "ARCHIVED")) {
    throw new AppError(404, "PROJECT_NOT_FOUND", "Project not found.");
  }
  return serializeProject(project, staff);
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
      approvalVerified: input.approvalVerified,
      approvalVerifiedAt: input.approvalVerified
        ? input.approvalVerifiedAt
          ? new Date(input.approvalVerifiedAt)
          : new Date()
        : null,
      developer: input.developer,
      mapUrl: input.mapUrl,
      latitude: input.latitude,
      longitude: input.longitude,
      totalAreaText: input.totalAreaText,
      description: input.description,
      highlightsJson: JSON.stringify(input.highlights),
      amenitiesJson: JSON.stringify(input.amenities),
      imagesJson: JSON.stringify(input.images),
      videosJson: JSON.stringify(input.videos),
      floorPlansJson: JSON.stringify(input.floorPlans),
      connectivityJson: JSON.stringify(input.connectivity),
      approvedDocsJson: JSON.stringify(input.approvedDocs),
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

  return serializeProject(project, true);
}

export async function updateProject(
  id: string,
  input: z.infer<typeof updateProjectSchema>,
  actorUserId: string
) {
  const existing = await prisma.project.findUnique({ where: { id } });
  if (!existing) throw new AppError(404, "PROJECT_NOT_FOUND", "Project not found.");

  const project = await prisma.project.update({
    where: { id },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.address !== undefined ? { address: input.address } : {}),
      ...(input.propertyType !== undefined ? { propertyType: input.propertyType } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(input.approvals !== undefined ? { approvals: input.approvals } : {}),
      ...(input.approvalVerified !== undefined ? { approvalVerified: input.approvalVerified } : {}),
      ...(input.approvalVerified === true && !existing.approvalVerifiedAt
        ? { approvalVerifiedAt: new Date() }
        : input.approvalVerifiedAt
          ? { approvalVerifiedAt: new Date(input.approvalVerifiedAt) }
          : {}),
      ...(input.developer !== undefined ? { developer: input.developer } : {}),
      ...(input.mapUrl !== undefined ? { mapUrl: input.mapUrl } : {}),
      ...(input.latitude !== undefined ? { latitude: input.latitude } : {}),
      ...(input.longitude !== undefined ? { longitude: input.longitude } : {}),
      ...(input.totalAreaText !== undefined ? { totalAreaText: input.totalAreaText } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.highlights ? { highlightsJson: JSON.stringify(input.highlights) } : {}),
      ...(input.amenities ? { amenitiesJson: JSON.stringify(input.amenities) } : {}),
      ...(input.images ? { imagesJson: JSON.stringify(input.images) } : {}),
      ...(input.videos ? { videosJson: JSON.stringify(input.videos) } : {}),
      ...(input.floorPlans ? { floorPlansJson: JSON.stringify(input.floorPlans) } : {}),
      ...(input.connectivity ? { connectivityJson: JSON.stringify(input.connectivity) } : {}),
      ...(input.approvedDocs ? { approvedDocsJson: JSON.stringify(input.approvedDocs) } : {}),
      ...(input.minPricePaise !== undefined ? { minPricePaise: input.minPricePaise } : {}),
      ...(input.maxPricePaise !== undefined ? { maxPricePaise: input.maxPricePaise } : {}),
      ...(input.minAreaSqft !== undefined ? { minAreaSqft: input.minAreaSqft } : {}),
      ...(input.maxAreaSqft !== undefined ? { maxAreaSqft: input.maxAreaSqft } : {}),
      ...(input.configurations !== undefined ? { configurations: input.configurations } : {}),
      ...(input.brochureUrl !== undefined ? { brochureUrl: input.brochureUrl } : {}),
    },
    include: { location: true, units: true },
  });

  await prisma.auditLog.create({
    data: {
      userId: actorUserId,
      action: "PROJECT_UPDATED",
      entityType: "PROJECT",
      entityId: project.id,
      detailJson: JSON.stringify({ name: project.name, approvalVerified: project.approvalVerified }),
    },
  });

  return serializeProject(project, true);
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
      builtUpAreaSqft: input.builtUpAreaSqft,
      carpetAreaSqft: input.carpetAreaSqft,
      pricePaise: input.pricePaise,
      facing: input.facing,
      floorPlanUrl: input.floorPlanUrl,
      notes: input.notes,
      status: input.status,
      version: 1,
    },
  });

  await prisma.unitHistory.create({
    data: {
      unitId: unit.id,
      fromStatus: null,
      toStatus: unit.status,
      fromPricePaise: null,
      toPricePaise: unit.pricePaise,
      actorUserId,
      note: "Initial unit created",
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
  if (input.expectedVersion !== undefined && existing.version !== input.expectedVersion) {
    throw new AppError(
      409,
      "UNIT_VERSION_CONFLICT",
      "This unit was updated by someone else. Refresh and try again."
    );
  }

  if (input.status && input.status !== existing.status) {
    const sale = await prisma.sale.findFirst({ where: { unitId, status: { in: ["BOOKED", "SOLD"] } } });
    if (sale) throw new AppError(409, "UNIT_HAS_SALE", "This unit has an active sale. Cancel the sale to change its status.");
    const hold = await prisma.holdRequest.findFirst({ where: { unitId, status: "APPROVED" } });
    if (hold) throw new AppError(409, "UNIT_ON_HOLD", "This unit is on hold. Release the hold to change its status.");
  }

  const updated = await prisma.$transaction(async (tx) => {
    const next = await tx.unit.update({
      where: { id: unitId },
      data: {
        ...(input.status ? { status: input.status } : {}),
        ...(input.pricePaise ? { pricePaise: input.pricePaise } : {}),
        ...(input.config ? { config: input.config } : {}),
        areaSqft: input.areaSqft,
        floor: input.floor,
        facing: input.facing,
        ...(input.notes !== undefined ? { notes: input.notes } : {}),
        version: { increment: 1 },
      },
    });
    await tx.unitHistory.create({
      data: {
        unitId: unitId,
        fromStatus: existing.status,
        toStatus: next.status,
        fromPricePaise: existing.pricePaise,
        toPricePaise: next.pricePaise,
        actorUserId,
        note: input.notes ?? null,
      },
    });
    await tx.auditLog.create({
      data: {
        userId: actorUserId,
        action: "UNIT_UPDATED",
        entityType: "UNIT",
        entityId: next.id,
        detailJson: JSON.stringify({
          fromStatus: existing.status,
          toStatus: next.status,
          fromPricePaise: existing.pricePaise,
          toPricePaise: next.pricePaise,
          version: next.version,
        }),
      },
    });
    return next;
  });

  return updated;
}

export async function getUnitHistory(unitId: string) {
  return prisma.unitHistory.findMany({
    where: { unitId },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
}
