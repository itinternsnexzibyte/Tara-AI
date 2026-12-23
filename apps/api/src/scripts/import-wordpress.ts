/**
 * Copies the old WordPress listings into the Listing table as unpublished drafts.
 *
 *   pnpm --filter @tara/api import:wordpress                 report only, changes nothing
 *   pnpm --filter @tara/api import:wordpress --apply         create the drafts and copy their photos
 *
 *   --skip-images         create the drafts without photos (a later --apply adds them)
 *   --report <file>       write the full report as JSON
 *   --allow-remote        needed when the database is not on this computer
 *
 * Safe to repeat: a listing that is already there is never changed, except that missing photos are added while
 * it is still waiting for review.
 */
import fs from "node:fs";
import path from "node:path";
import { prisma } from "@tara/db";
import { formatListingPrice } from "@tara/shared";
import { env } from "../config.js";
import { getStorage } from "../lib/providers.js";
import { toColumns } from "../modules/listings/service.js";
import { findPlaceholderPins, imageUrls, mapWpProperty, noteDuplicates, smallImageUrls, type MappedListing, type WpProperty } from "../modules/listings/wordpress.js";

const SITE = "https://thehyderabadproperties.com";
const args = process.argv.slice(2).filter((a) => a !== "--");
const reportAt = args.indexOf("--report");
const reportFile = reportAt >= 0 ? args[reportAt + 1] : undefined;
const known = ["--apply", "--skip-images", "--allow-remote", "--report"];
const unknown = args.filter((a, i) => !known.includes(a) && !(reportAt >= 0 && i === reportAt + 1));
const apply = args.includes("--apply");

async function get(url: string): Promise<Response> {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(60_000) });
      if (res.ok) return res;
      if (res.status < 500 || attempt === 3) throw new Error(`${res.status} from ${url}`);
    } catch (err) {
      if (attempt === 3 || (err instanceof Error && /^4\d\d /.test(err.message))) throw err;
    }
    await new Promise((r) => setTimeout(r, attempt * 1000));
  }
}

async function getAll<T>(route: string, perPage: number): Promise<T[]> {
  const page = (n: number) => get(`${SITE}/wp-json/wp/v2/${route}${route.includes("?") ? "&" : "?"}per_page=${perPage}&page=${n}`);
  const first = await page(1);
  const pages = Number(first.headers.get("x-wp-totalpages") ?? 1);
  const rest = await Promise.all(Array.from({ length: pages - 1 }, (_, i) => page(i + 2).then((r) => r.json() as Promise<T[]>)));
  return [(await first.json()) as T[], ...rest].flat();
}

async function inBatches<T>(items: T[], size: number, run: (item: T) => Promise<void>) {
  for (let i = 0; i < items.length; i += size) await Promise.all(items.slice(i, i + size).map(run));
}

async function fetchImage(url: string) {
  // Only ever fetch from the old website, whatever its data says
  if (new URL(url).origin !== SITE) throw new Error("not hosted on the old website");
  const res = await get(url);
  const mimeType = (res.headers.get("content-type") ?? "").split(";")[0]!.trim();
  if (!mimeType.startsWith("image/")) throw new Error(`not an image (${mimeType})`);
  return { buffer: Buffer.from(await res.arrayBuffer()), mimeType };
}

async function copyImages(urls: string[], smaller: Map<string, string>, failures: string[]): Promise<string[]> {
  const storage = getStorage();
  const stored: Array<string | null> = urls.map(() => null);
  await inBatches(urls.map((url, i) => ({ url, i })), 4, async ({ url, i }) => {
    try {
      const { buffer, mimeType } = await fetchImage(url);
      // The photo is worth having without its small copy
      const small = smaller.has(url) ? await fetchImage(smaller.get(url)!).catch(() => null) : null;
      stored[i] = (await storage.uploadBuffer({ buffer, small: small?.mimeType === mimeType ? small.buffer : undefined, mimeType, folder: "listings" })).url;
    } catch (err) {
      failures.push(`${url}: ${err instanceof Error ? err.message : String(err)}`);
    }
  });
  return stored.filter((u): u is string => u !== null);
}

async function main() {
  if (unknown.length) throw new Error(`Unknown option: ${unknown.join(" ")}`);
  if (reportAt >= 0 && (!reportFile || reportFile.startsWith("--"))) throw new Error("--report needs a file name.");
  const isLocal = env.DATABASE_URL.startsWith("file:") || /@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(env.DATABASE_URL);
  if (apply && !isLocal && !args.includes("--allow-remote")) {
    throw new Error("This database is not on this computer. Add --allow-remote if you really mean to import into it.");
  }

  const [properties, ...taxonomies] = await Promise.all([
    getAll<WpProperty>("properties", 20),
    ...["property-types", "property-cities", "property-statuses", "property-features"].map((t) => getAll<{ id: number; name: string }>(t, 100)),
  ]);
  const mediaIds = [...new Set(properties.map((p) => p.featured_media).filter(Boolean))];
  const media = mediaIds.length ? await getAll<{ id: number; source_url: string }>(`media?include=${mediaIds.join(",")}`, 50) : [];
  const featured = new Map(media.map((m) => [m.id, m.source_url]));

  const terms = { names: new Map(taxonomies.flat().map((t) => [t.id, t.name])), areas: taxonomies[1]!.map((t) => t.name) };
  const pins = findPlaceholderPins(properties);
  const listings: MappedListing[] = [];
  const skipped: Array<{ id: number; title: string; reason: string }> = [];
  const images = new Map<number, string[]>();
  const smaller = new Map<string, string>();
  for (const p of properties) {
    const mapped = mapWpProperty(p, terms, pins);
    if ("skipped" in mapped) {
      skipped.push({ id: p.id, title: p.title.rendered, reason: mapped.skipped });
      continue;
    }
    listings.push(mapped.listing);
    images.set(p.id, imageUrls(p, featured.get(p.featured_media)));
    for (const [full, small] of smallImageUrls(p)) smaller.set(full, small);
    if (!images.get(p.id)!.length) mapped.listing.notes.push("There are no photos.");
  }
  noteDuplicates(listings, new Map(properties.map((p) => [p.id, p.title.rendered])));

  console.log(`${properties.length} properties on the old website, ${listings.length} to import, ${skipped.length} skipped.\n`);
  for (const l of listings) {
    console.log(`${l.referenceId}  ${l.title}  |  ${formatListingPrice(l)}  |  ${l.areaValue ?? "?"} ${l.areaUnit}  |  photos: ${images.get(l.legacyWpId)!.length}`);
    for (const n of l.notes.slice(2)) console.log(`    ! ${n}`);
  }
  for (const s of skipped) console.log(`Skipped ${s.id} (${s.title}): ${s.reason}`);
  if (reportFile) {
    fs.mkdirSync(path.dirname(path.resolve(reportFile)), { recursive: true });
    fs.writeFileSync(reportFile, JSON.stringify({ listings: listings.map((l) => ({ ...l, images: images.get(l.legacyWpId) })), skipped }, null, 2));
  }

  if (!apply) {
    console.log("\nReport only. Nothing was changed. Add --apply to create the drafts.");
    return;
  }

  const count = { created: 0, unchanged: 0, photosAdded: 0 };
  const failures: string[] = [];
  const withImages = !args.includes("--skip-images");
  await inBatches(listings, withImages ? 3 : 1, async (mapped) => {
    const { legacyWpId, slug, referenceId, notes, ...input } = mapped;
    const existing = await prisma.listing.findUnique({ where: { legacyWpId } });
    const wantsImages = withImages && (!existing || (existing.needsReview && existing.imagesJson === "[]"));
    const urls = wantsImages ? await copyImages(images.get(legacyWpId)!, smaller, failures) : [];
    if (existing) {
      if (!urls.length) return void count.unchanged++;
      await prisma.listing.update({ where: { id: existing.id }, data: { imagesJson: JSON.stringify(urls) } });
      return void count.photosAdded++;
    }
    const slugTaken = await prisma.listing.findUnique({ where: { slug }, select: { id: true } });
    await prisma.listing.create({
      data: {
        ...(await toColumns(input)),
        title: input.title,
        propertyType: input.propertyType,
        slug: slugTaken ? `${slug}-${legacyWpId}` : slug,
        referenceId,
        legacyWpId,
        source: "WORDPRESS",
        status: "DRAFT",
        needsReview: true,
        reviewNotesJson: JSON.stringify(notes),
        imagesJson: JSON.stringify(urls),
      },
    });
    count.created++;
  });
  await prisma.auditLog.create({
    data: { action: "LISTINGS_IMPORTED", entityType: "LISTING", detailJson: JSON.stringify({ ...count, skipped: skipped.length, failedPhotos: failures.length }) },
  });
  console.log(`\nCreated ${count.created} drafts, added photos to ${count.photosAdded}, left ${count.unchanged} as they were.`);
  if (failures.length) console.log(`${failures.length} photos could not be copied:\n  ${failures.join("\n  ")}`);
}

main()
  .catch((err: unknown) => {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
