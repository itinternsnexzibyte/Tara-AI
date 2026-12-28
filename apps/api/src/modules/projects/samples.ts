import { prisma } from "@tara/db";

/** The made-up projects that came with the software. Their prices and approval numbers are not real. */
export const SAMPLE_SLUGS = ["lakeview-residency", "greenfield-plots", "courtyard-villas", "orchard-heights", "sunrise-enclave", "cedar-park", "kokapet-sky-residences", "tellapur-garden-villas"];

/** When the samples were taken off the website. A project that staff change or restore later is left alone. */
const RETIRED_AT = new Date("2026-12-28T00:00:00Z");

/** Hides the sample projects from the website and Tara. Staff still see them as archived and can restore them. */
export async function archiveSampleProjects(slugs = SAMPLE_SLUGS): Promise<number> {
  const { count } = await prisma.project.updateMany({
    where: { slug: { in: slugs }, developer: null, status: { not: "ARCHIVED" }, updatedAt: { lt: RETIRED_AT } },
    data: { status: "ARCHIVED" },
  });
  return count;
}
