import { prisma } from "@tara/db";
import { FLATS, type FlatRow } from "./flats.data.js";

const THEMES = ["orchard", "lakeview", "cedar"];
const STATUS_TEXT = { READY: "ready to move", ONGOING: "under construction", UPCOMING: "a new launch", RESALE: "available as resale homes" };

/** The sheet has no prices or flat sizes, so both stay 0, which the website shows as "Price on request". */
export function flatToProject([name, developer, location, status, landArea, configurations, blocks, homes, floors]: FlatRow, index = 0) {
  const blockText = `${blocks} ${blocks === 1 ? "block" : "blocks"}`;
  const homeText = `${homes.toLocaleString("en-IN")} homes`;
  return {
    slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
    name,
    address: `${location}, Hyderabad`,
    propertyType: "APARTMENT",
    status,
    approvals: "",
    description: `${name} is a ${configurations} apartment project by ${developer} in ${location}, Hyderabad. It is ${STATUS_TEXT[status]}, with ${homeText} in ${blockText} on ${landArea}.`,
    highlightsJson: JSON.stringify([configurations, blockText, homeText, `${floors} floors`]),
    minPricePaise: 0,
    maxPricePaise: 0,
    minAreaSqft: 0,
    maxAreaSqft: 0,
    configurations,
    developer,
    totalAreaText: landArea,
    heroTheme: THEMES[index % THEMES.length]!,
  };
}

/** Adds the flats that are not in the database yet. Projects already there keep whatever staff have changed. */
export async function addMissingFlats(): Promise<number> {
  const flats = FLATS.map((row, i) => ({ location: row[2], data: flatToProject(row, i) }));
  const existing = await prisma.project.findMany({ where: { slug: { in: flats.map((f) => f.data.slug) } }, select: { slug: true } });
  const known = new Set(existing.map((p) => p.slug));
  const missing = flats.filter((f) => !known.has(f.data.slug));
  const locationIds = new Map<string, string>();
  for (const name of new Set(missing.map((f) => f.location))) {
    const location = await prisma.location.upsert({ where: { name }, update: {}, create: { name, city: "Hyderabad" } });
    locationIds.set(name, location.id);
  }
  for (const f of missing) {
    // An upsert, so that two servers starting together do not collide
    await prisma.project.upsert({ where: { slug: f.data.slug }, update: {}, create: { ...f.data, locationId: locationIds.get(f.location)! } });
  }
  return missing.length;
}
