import { prisma } from "@tara/db";
import { formatListingPrice, type PriceUnit, type PROPERTY_TYPES } from "@tara/shared";
import { env } from "../../config.js";
import { listPublished } from "../listings/service.js";

type PropertyType = (typeof PROPERTY_TYPES)[number];
type PublicListing = Awaited<ReturnType<typeof listPublished>>["items"][number];

const TYPES: Array<[RegExp, PropertyType[]]> = [
  [/\bvillas?\b|విల్లా/i, ["VILLA"]],
  [/\b(flats?|apartments?)\b|ఫ్లాట్|అపార్ట్/i, ["APARTMENT", "GATED_COMMUNITY"]],
  [/\bplots?\b|ప్లాట్/i, ["PLOT"]],
  [/\b(independent house|houses?)\b|ఇల్లు/i, ["INDEPENDENT_HOUSE", "GATED_COMMUNITY"]],
  [/\b(commercial|offices?|shops?|showrooms?|retail)\b/i, ["COMMERCIAL"]],
];
const REFERENCE = /\bthp[\s-]?(\d{3,7})\b/gi;
const RENT = /\b(rent|rental|lease)\b|అద్దె/i;
const UNITS: Record<string, string> = { SQFT: "sq ft", SQYD: "sq yd", ACRE: "acres" };

/** Areas that a visitor can already see on the website. Unpublished listings must not reveal theirs. */
export async function publicAreas(): Promise<string[]> {
  const rows = await prisma.location.findMany({
    where: { OR: [{ projects: { some: { status: { not: "ARCHIVED" } } } }, { listings: { some: { status: "PUBLISHED" } } }] },
    select: { name: true },
  });
  return rows.map((r) => r.name);
}

/** The longest name first, so "Kokapet Extension" is not read as "Kokapet". */
export function findArea(text: string, areas: string[]): string | undefined {
  const lower = ` ${text.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")} `;
  return [...areas].sort((a, b) => b.length - a.length).find((a) => lower.includes(` ${a.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim()} `));
}

/** Only what a visitor can see on the page. The owner's free-text description stays out of the AI's context. */
export function listingFacts(l: PublicListing) {
  return {
    id: l.id,
    slug: l.slug,
    projectId: l.projectId,
    propertyType: l.propertyType,
    reference: l.referenceId,
    title: l.title,
    area: l.location?.name ?? null,
    purpose: l.purpose === "RENT" ? "for rent" : "for sale",
    price: formatListingPrice({ ...l, priceUnit: l.priceUnit as PriceUnit }),
    /** Only a whole sale price can be used for a loan estimate. */
    totalPaise: l.purpose === "SALE" && l.priceUnit === "TOTAL" && !l.priceOnRequest ? l.pricePaise : null,
    size: l.areaValue ? `${l.areaValue.toLocaleString("en-IN")} ${UNITS[l.areaUnit] ?? l.areaUnit}` : null,
    bedrooms: l.bedrooms,
    bathrooms: l.bathrooms,
    facing: l.facing?.toLowerCase().replaceAll("_", " ") ?? null,
    furnishing: l.furnishing?.toLowerCase().replaceAll("_", " ") ?? null,
    possession: l.possession === "READY" ? "ready to move" : l.possession === "UNDER_CONSTRUCTION" ? "under construction" : null,
    amenities: l.amenities.slice(0, 12),
    image: l.images[0] ?? null,
    url: `${env.PUBLIC_WEB_URL.replace(/\/$/, "")}/properties/${l.slug}`,
  };
}
export type ListingFacts = ReturnType<typeof listingFacts>;

const published = async (query: object) =>
  (await listPublished({ page: 1, limit: 3, sort: "relevance", ...query } as Parameters<typeof listPublished>[0])).items.map(listingFacts);

const lastReference = (text: string) => {
  const found = [...text.matchAll(REFERENCE)].at(-1);
  return found ? `THP-${found[1]}` : undefined;
};

/**
 * Finds published properties for one chat message.
 * - `asked`: a reference typed in this message, even when nothing is published under it
 * - `focus`: the property the conversation is about: typed now, open on the visitor's screen, or typed earlier
 * - `describes`: whether this message says what kind of property the visitor wants
 * - `matches`: search results, only when this message describes what the visitor wants
 */
export async function findListings(input: { latest: string; earlier: string; areas: string[]; listingSlug?: string; budgetPaise?: number }) {
  const asked = lastReference(input.latest);
  const byReference = async (ref?: string) => {
    if (!ref) return undefined;
    const row = await prisma.listing.findFirst({ where: { referenceId: ref, status: "PUBLISHED" }, select: { id: true } });
    return row ? (await published({ ids: [row.id] }))[0] : undefined;
  };
  const onScreen = async () => {
    if (!input.listingSlug) return undefined;
    const row = await prisma.listing.findFirst({ where: { slug: input.listingSlug, status: "PUBLISHED" }, select: { id: true } });
    return row ? (await published({ ids: [row.id] }))[0] : undefined;
  };
  const focus = asked ? await byReference(asked) : ((await onScreen()) ?? (await byReference(lastReference(input.earlier))));

  const all = `${input.earlier} ${input.latest}`;
  const typeIn = (text: string) => TYPES.find(([re]) => re.test(text))?.[1];
  const bedsIn = (text: string) => Number(/\b(\d)\s*bhk\b/i.exec(text)?.[1]) || undefined;
  const describes = Boolean(findArea(input.latest, input.areas) || typeIn(input.latest) || bedsIn(input.latest) || RENT.test(input.latest) || /\b(show|list|available|find|looking for)\b.*\bpropert/i.test(input.latest));
  let matches: ListingFacts[] = [];
  if (!asked && describes) {
    const rent = RENT.test(all);
    const area = findArea(input.latest, input.areas) ?? findArea(input.earlier, input.areas);
    matches = await published({
      purpose: rent ? "RENT" : "SALE",
      propertyType: typeIn(input.latest) ?? typeIn(input.earlier),
      location: area ? [area] : undefined,
      bedrooms: bedsIn(input.latest) ?? bedsIn(input.earlier),
      // Budgets in lakh or crore are for buying; a little above still interests most buyers
      maxPricePaise: !rent && input.budgetPaise ? input.budgetPaise * 1.1 : undefined,
    });
  }
  return { asked, focus, matches, describes };
}

/** One line for a list: name, reference, area and price with its unit. */
export const listingLine = (l: ListingFacts, withUrl: boolean) =>
  `${l.title} (${[l.reference, l.area, l.price].filter(Boolean).join(", ")})${withUrl ? ` ${l.url}` : ""}`;

/** What is recorded about one property. Missing facts are left out, never guessed. */
export function listingSummary(l: ListingFacts): string {
  const facts = [
    l.size,
    l.bedrooms ? `${l.bedrooms} ${l.bedrooms === 1 ? "bedroom" : "bedrooms"}` : null,
    l.bathrooms ? `${l.bathrooms} ${l.bathrooms === 1 ? "bathroom" : "bathrooms"}` : null,
    l.facing && `${l.facing} facing`,
    l.furnishing,
    l.possession,
  ].filter(Boolean);
  return `${l.title} (${l.reference})${l.area ? ` in ${l.area}` : ""} is listed ${l.purpose}. Price: ${l.price}.${facts.length ? ` ${facts.join(", ")}.` : ""}`;
}
