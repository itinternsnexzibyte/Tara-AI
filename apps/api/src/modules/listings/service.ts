import crypto from "node:crypto";
import { prisma, type Listing, type Location, type Prisma } from "@tara/db";
import type { z } from "zod";
import {
  areaToSqft,
  comparablePricePaise,
  type AreaUnit,
  type createListingSchema,
  type listingMediaSchema,
  type ListingQuery,
  type manageListingQuerySchema,
  type PriceUnit,
  type updateListingSchema,
} from "@tara/shared";
import { env } from "../../config.js";
import { storeUpload } from "../../lib/providers.js";
import { AppError } from "../../middleware/error.js";

/** Postgres matches case exactly unless told otherwise; SQLite already ignores case. */
const insensitive = env.DATABASE_URL.startsWith("postgres") ? { mode: "insensitive" as const } : {};

type Row = Listing & { location: Location | null };
const include = { location: true } as const;

export function parseList(raw: string): string[] {
  try {
    const parsed: unknown = JSON.parse(raw || "[]");
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function toPublic(l: Row) {
  return {
    id: l.id,
    slug: l.slug,
    referenceId: l.referenceId,
    title: l.title,
    description: l.description,
    purpose: l.purpose,
    propertyType: l.propertyType,
    status: l.status,
    location: l.location ? { id: l.location.id, name: l.location.name, city: l.location.city } : null,
    address: l.address,
    latitude: l.latitude,
    longitude: l.longitude,
    pricePaise: l.priceOnRequest ? null : l.pricePaise,
    priceUnit: l.priceUnit,
    priceOnRequest: l.priceOnRequest || !l.pricePaise,
    areaValue: l.areaValue,
    areaUnit: l.areaUnit,
    areaSqft: l.areaSqft,
    bedrooms: l.bedrooms,
    bathrooms: l.bathrooms,
    furnishing: l.furnishing,
    facing: l.facing,
    possession: l.possession,
    amenities: parseList(l.amenitiesJson),
    images: parseList(l.imagesJson),
    floorPlans: parseList(l.floorPlansJson),
    videoUrl: l.videoUrl,
    featured: l.featured,
    verified: l.verified,
    verifiedAt: l.verifiedAt,
    projectId: l.projectId,
    publishedAt: l.publishedAt,
    updatedAt: l.updatedAt,
  };
}

/** Adds what only staff may see: the hidden price, where the listing came from and what still needs checking. */
const toStaff = (l: Row) => ({
  ...toPublic(l),
  pricePaise: l.pricePaise,
  priceOnRequest: l.priceOnRequest,
  source: l.source,
  legacyWpId: l.legacyWpId,
  needsReview: l.needsReview,
  reviewNotes: parseList(l.reviewNotesJson),
  createdAt: l.createdAt,
});

const range = (gte?: number, lte?: number) =>
  gte === undefined && lte === undefined ? undefined : { ...(gte === undefined ? {} : { gte }), ...(lte === undefined ? {} : { lte }) };

function buildWhere(q: ListingQuery): Prisma.ListingWhereInput {
  // A monthly rent and a sale price cannot be compared, so a price filter or sort means sales unless told otherwise
  const comparesPrice = q.minPricePaise !== undefined || q.maxPricePaise !== undefined || q.sort.startsWith("price");
  return {
    id: q.ids && { in: q.ids },
    purpose: q.purpose ?? (comparesPrice ? "SALE" : undefined),
    propertyType: q.propertyType?.length ? { in: q.propertyType } : undefined,
    location: q.location?.length ? { name: { in: q.location } } : undefined,
    comparablePricePaise: range(q.minPricePaise, q.maxPricePaise),
    areaSqft: range(q.minAreaSqft, q.maxAreaSqft),
    bedrooms: range(q.bedrooms),
    bathrooms: range(q.bathrooms),
    furnishing: q.furnishing?.length ? { in: q.furnishing } : undefined,
    facing: q.facing?.length ? { in: q.facing } : undefined,
    possession: q.possession,
    featured: q.featured === undefined ? undefined : q.featured === "true",
    AND: [
      ...(q.amenities ?? []).map((a) => ({ amenitiesJson: { contains: JSON.stringify(a) } })),
      // Every word must match somewhere, so "villa kokapet" finds a villa in Kokapet
      ...(q.q ? q.q.split(/\s+/).slice(0, 8) : []).map((word) => ({
        OR: [
          { title: { contains: word, ...insensitive } },
          { description: { contains: word, ...insensitive } },
          { address: { contains: word, ...insensitive } },
          { referenceId: { contains: word, ...insensitive } },
          { location: { name: { contains: word, ...insensitive } } },
        ],
      })),
    ],
  };
}

function buildOrder(sort: ListingQuery["sort"]): Prisma.ListingOrderByWithRelationInput[] {
  const last = { id: "asc" as const };
  switch (sort) {
    case "price_asc":
      return [{ comparablePricePaise: { sort: "asc", nulls: "last" } }, last];
    case "price_desc":
      return [{ comparablePricePaise: { sort: "desc", nulls: "last" } }, last];
    case "area_desc":
      return [{ areaSqft: { sort: "desc", nulls: "last" } }, last];
    case "relevance":
      return [{ featured: "desc" }, ...buildOrder("newest")];
    default:
      return [{ publishedAt: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }, last];
  }
}

/** Best match first: the reference, then words in the title, then the area, then the description. */
async function idsByRelevance(where: Prisma.ListingWhereInput, words: string[]) {
  const rows = await prisma.listing.findMany({
    where,
    select: { id: true, title: true, referenceId: true, location: { select: { name: true } } },
    orderBy: buildOrder("relevance"),
  });
  const score = (r: (typeof rows)[number]) =>
    words.reduce(
      (sum, w) =>
        sum +
        (r.referenceId.toLowerCase() === w ? 100 : 0) +
        (r.title.toLowerCase().includes(w) ? 3 : 0) +
        (r.location?.name.toLowerCase().includes(w) ? 2 : 0),
      0
    );
  // The sort keeps equal scores in the order the database gave them
  return rows.map((r) => ({ id: r.id, score: score(r) })).sort((a, b) => b.score - a.score).map((r) => r.id);
}

async function findPage<T>(where: Prisma.ListingWhereInput, q: ListingQuery, map: (l: Row) => T) {
  if (q.sort === "relevance" && q.q) {
    const ids = await idsByRelevance(where, q.q.toLowerCase().split(/\s+/));
    const pageIds = ids.slice((q.page - 1) * q.limit, q.page * q.limit);
    const rows = await prisma.listing.findMany({ where: { id: { in: pageIds } }, include });
    const items = pageIds.flatMap((id) => rows.find((r) => r.id === id) ?? []).map(map);
    return { items, total: ids.length, page: q.page, limit: q.limit, totalPages: Math.ceil(ids.length / q.limit) };
  }
  const [total, rows] = await Promise.all([
    prisma.listing.count({ where }),
    prisma.listing.findMany({ where, include, orderBy: buildOrder(q.sort), skip: (q.page - 1) * q.limit, take: q.limit }),
  ]);
  return { items: rows.map(map), total, page: q.page, limit: q.limit, totalPages: Math.ceil(total / q.limit) };
}

export const listPublished = (q: ListingQuery) => findPage({ ...buildWhere(q), status: "PUBLISHED" }, q, toPublic);

export const listForStaff = (q: z.infer<typeof manageListingQuerySchema>) =>
  findPage(
    {
      ...buildWhere(q),
      status: q.status?.length ? { in: q.status } : undefined,
      needsReview: q.needsReview === undefined ? undefined : q.needsReview === "true",
    },
    q,
    toStaff
  );

export async function getPublished(slug: string) {
  const row = await prisma.listing.findFirst({ where: { slug, status: "PUBLISHED" }, include });
  if (!row) throw new AppError(404, "LISTING_NOT_FOUND", "Property not found.");
  return toPublic(row);
}

export async function getForStaff(id: string) {
  const row = await prisma.listing.findUnique({ where: { id }, include });
  if (!row) throw new AppError(404, "LISTING_NOT_FOUND", "Property not found.");
  const submission = await prisma.propertySubmission.findFirst({ where: { listingId: id }, select: { id: true } });
  return { ...toStaff(row), submissionId: submission?.id ?? null };
}

/**
 * What the published listings contain, so the page can hide filters that would find nothing.
 * Reads every published row; move the counts into SQL if there are ever many thousands.
 */
export async function getFacets(purpose?: string) {
  const rows = await prisma.listing.findMany({
    where: { status: "PUBLISHED" },
    select: {
      purpose: true, propertyType: true, bedrooms: true, bathrooms: true, furnishing: true, facing: true, possession: true,
      amenitiesJson: true, comparablePricePaise: true, areaSqft: true, location: { select: { name: true } },
    },
  });
  const count = (values: Array<string | number | null | undefined>) => {
    const counts = new Map<string | number, number>();
    for (const v of values) if (v !== null && v !== undefined) counts.set(v, (counts.get(v) ?? 0) + 1);
    return [...counts].map(([value, n]) => ({ value, count: n })).sort((a, b) => b.count - a.count || (a.value < b.value ? -1 : 1));
  };
  const bounds = (values: Array<number | null>) => {
    const known = values.filter((v): v is number => v !== null);
    return known.length ? { min: known.reduce((a, b) => Math.min(a, b)), max: known.reduce((a, b) => Math.max(a, b)) } : null;
  };
  const scope = purpose ? rows.filter((r) => r.purpose === purpose) : rows;
  // Rents would drag the lowest price down to a few thousand rupees
  const priced = scope.filter((r) => r.purpose === (purpose ?? "SALE"));
  return {
    total: scope.length,
    purposes: count(rows.map((r) => r.purpose)),
    propertyTypes: count(scope.map((r) => r.propertyType)),
    locations: count(scope.map((r) => r.location?.name)),
    bedrooms: count(scope.map((r) => r.bedrooms)),
    bathrooms: count(scope.map((r) => r.bathrooms)),
    furnishings: count(scope.map((r) => r.furnishing)),
    facings: count(scope.map((r) => r.facing)),
    possessions: count(scope.map((r) => r.possession)),
    amenities: count(scope.flatMap((r) => parseList(r.amenitiesJson))),
    pricePaise: bounds(priced.map((r) => r.comparablePricePaise)),
    areaSqft: bounds(scope.map((r) => r.areaSqft)),
  };
}

export type ListingInput = Partial<z.infer<typeof createListingSchema>>;

/** Turns validated input into columns, and keeps the derived area and price in step with it. */
export async function toColumns(input: ListingInput, existing?: Listing) {
  const { locationName, amenities, images, floorPlans, projectId, slug: _slug, ...plain } = input;
  if (projectId && !(await prisma.project.findUnique({ where: { id: projectId }, select: { id: true } }))) {
    throw new AppError(400, "PROJECT_NOT_FOUND", "Project not found.", { projectId: "Project not found" });
  }
  const location = locationName
    ? await prisma.location.upsert({ where: { name: locationName }, update: {}, create: { name: locationName } })
    : null;
  const merged = {
    pricePaise: input.pricePaise !== undefined ? input.pricePaise : existing?.pricePaise,
    priceUnit: (input.priceUnit ?? existing?.priceUnit ?? "TOTAL") as PriceUnit,
    priceOnRequest: input.priceOnRequest ?? existing?.priceOnRequest ?? false,
    areaValue: input.areaValue !== undefined ? input.areaValue : existing?.areaValue,
    areaUnit: (input.areaUnit ?? existing?.areaUnit ?? "SQFT") as AreaUnit,
  };
  const areaSqft = areaToSqft(merged.areaValue, merged.areaUnit);
  return {
    ...plain,
    ...(locationName !== undefined ? { locationId: location?.id ?? null } : {}),
    ...(projectId !== undefined ? { projectId: projectId || null } : {}),
    ...(amenities ? { amenitiesJson: JSON.stringify(amenities) } : {}),
    ...(images ? { imagesJson: JSON.stringify(images) } : {}),
    ...(floorPlans ? { floorPlansJson: JSON.stringify(floorPlans) } : {}),
    ...(input.verified !== undefined && input.verified !== existing?.verified
      ? { verifiedAt: input.verified ? new Date() : null }
      : {}),
    areaSqft,
    comparablePricePaise: comparablePricePaise({ ...merged, areaSqft }),
  };
}

/** A visitor must never see a half-finished or unchecked listing. */
function assertPublishable(l: {
  needsReview?: boolean;
  locationId?: string | null;
  pricePaise?: number | null;
  priceOnRequest?: boolean;
  purpose?: string;
  priceUnit?: string;
  description?: string;
}) {
  const fields: Record<string, string> = {};
  if (l.needsReview) fields.reviewed = "Check the price, availability and details, then mark it as reviewed";
  if (!l.locationId) fields.locationName = "Add a location";
  if (!l.pricePaise && !l.priceOnRequest) fields.pricePaise = "Add a price or choose price on request";
  if ((l.purpose === "RENT") !== (l.priceUnit === "PER_MONTH")) fields.priceUnit = "Rentals are priced per month, sales are not";
  if ((l.description ?? "").length < 20) fields.description = "Write a short description";
  if (Object.keys(fields).length) {
    throw new AppError(409, "LISTING_NOT_READY", "This listing is not ready to publish.", fields);
  }
}

export const newReference = () => `THP-${crypto.randomInt(10_000, 100_000)}`;

const slugify = (text: string) =>
  text.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 120);

/** Adds one photo or floor plan to the end of a listing. */
export async function addListingMedia(id: string, input: z.infer<typeof listingMediaSchema>, actorUserId: string) {
  const row = await prisma.listing.findUnique({ where: { id }, select: { id: true } });
  if (!row) throw new AppError(404, "LISTING_NOT_FOUND", "Property not found.");
  if (input.kind === "images" && input.mimeType === "application/pdf") throw new AppError(400, "INVALID_UPLOAD", "Choose a JPEG, PNG or WebP photo.");
  const file = await storeUpload(input, "listings");
  const column = input.kind === "images" ? "imagesJson" : "floorPlansJson";
  // Read again inside the transaction, because the upload took a while
  const updated = await prisma.$transaction(async (tx) => {
    const now = parseList((await tx.listing.findUniqueOrThrow({ where: { id } }))[column]);
    if (now.length >= (input.kind === "images" ? 60 : 20)) throw new AppError(400, "TOO_MANY_FILES", "This listing already has the most files it can hold.");
    return tx.listing.update({ where: { id }, data: { [column]: JSON.stringify([...now, file.url]) }, include });
  });
  await audit(actorUserId, "MEDIA_UPLOADED", id, { key: file.key, mimeType: file.mimeType });
  return toStaff(updated);
}

const audit = (userId: string, action: string, id: string, detail: object) =>
  prisma.auditLog.create({ data: { userId, action, entityType: "LISTING", entityId: id, detailJson: JSON.stringify(detail) } });

type Origin = { source: "SUBMISSION"; needsReview: true; reviewNotesJson: string };

export async function createListing(input: z.infer<typeof createListingSchema>, actorUserId: string, origin?: Origin) {
  let referenceId = newReference();
  while (await prisma.listing.findUnique({ where: { referenceId }, select: { id: true } })) referenceId = newReference();
  const slug = input.slug ?? `${slugify(input.title)}-${referenceId.slice(4)}`.replace(/^-/, "");
  if (await prisma.listing.findUnique({ where: { slug }, select: { id: true } })) {
    throw new AppError(409, "SLUG_TAKEN", "Another listing already uses this web address.", { slug: "Already in use" });
  }
  const columns = await toColumns(input);
  const data = {
    ...columns,
    ...origin,
    title: input.title,
    propertyType: input.propertyType,
    slug,
    referenceId,
    priceUnit: input.priceUnit ?? (input.purpose === "RENT" ? "PER_MONTH" : "TOTAL"),
    ...(input.status === "PUBLISHED" ? { publishedAt: new Date() } : {}),
  };
  if (input.status === "PUBLISHED") assertPublishable({ purpose: "SALE", ...data });
  const row = await prisma.listing.create({ data, include });
  await audit(actorUserId, "LISTING_CREATED", row.id, { referenceId, title: row.title, status: row.status });
  return toStaff(row);
}

export async function updateListing(id: string, input: z.infer<typeof updateListingSchema>, actorUserId: string) {
  const existing = await prisma.listing.findUnique({ where: { id } });
  if (!existing) throw new AppError(404, "LISTING_NOT_FOUND", "Property not found.");
  const { reviewed, ...changes } = input;
  const data = {
    ...(await toColumns(changes, existing)),
    ...(reviewed ? { needsReview: false, reviewNotesJson: "[]" } : {}),
    ...(input.status === "PUBLISHED" && !existing.publishedAt ? { publishedAt: new Date() } : {}),
  };
  const next = { ...existing, ...data };
  if (next.status === "PUBLISHED") assertPublishable(next);
  const row = await prisma.listing.update({ where: { id }, data, include });
  await audit(actorUserId, "LISTING_UPDATED", id, {
    referenceId: row.referenceId,
    changed: Object.keys(input),
    ...(existing.status !== row.status ? { fromStatus: existing.status, toStatus: row.status } : {}),
    ...(existing.pricePaise !== row.pricePaise ? { fromPricePaise: existing.pricePaise, toPricePaise: row.pricePaise } : {}),
    ...(reviewed ? { clearedNotes: parseList(existing.reviewNotesJson) } : {}),
  });
  return toStaff(row);
}
