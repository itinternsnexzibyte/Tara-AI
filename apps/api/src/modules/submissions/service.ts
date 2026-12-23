import { prisma, type PropertySubmission } from "@tara/db";
import { normalizePhoneE164, resolvePermissions, smallPhoto, type createListingSchema, type Role, type submissionSchema } from "@tara/shared";
import type { z } from "zod";
import { env, logger } from "../../config.js";
import { getStorage } from "../../lib/providers.js";
import { AppError } from "../../middleware/error.js";
import { createListing, parseList } from "../listings/service.js";
import { notify } from "../messaging/notify.js";

const insensitive = env.DATABASE_URL.startsWith("postgres") ? { mode: "insensitive" as const } : {};
const notFound = () => new AppError(404, "SUBMISSION_NOT_FOUND", "This submission was not found.");

const audit = (userId: string, action: string, id: string, detail: object = {}) =>
  prisma.auditLog.create({ data: { userId, action, entityType: "SUBMISSION", entityId: id, detailJson: JSON.stringify(detail) } });

async function removePhotos(keys: string[]) {
  const storage = getStorage();
  for (const key of keys) {
    await storage.removePrivate(key).catch((err: unknown) => logger.error({ err, key }, "A private photo could not be deleted"));
  }
}

async function tellReviewers(title: string, body: string) {
  const [staff, overrides] = await Promise.all([
    prisma.user.findMany({ where: { active: true, role: { not: "CUSTOMER" } }, select: { id: true, role: true } }),
    prisma.rolePermission.findMany(),
  ]);
  const reviewers = staff.filter((u) => resolvePermissions(u.role as Role, overrides.filter((o) => o.role === u.role)).includes("submissions.review"));
  await notify(reviewers.map((u) => u.id), title, body, "/crm/submissions");
}

/** Stores an owner's property for review. Nothing about it becomes public here. */
export async function submitProperty(input: z.infer<typeof submissionSchema>, userId: string | null) {
  const { photos, amenities, consentGranted: _consent, email, phone: typed, ...plain } = input;
  let phone: string;
  try {
    phone = normalizePhoneE164(typed);
  } catch {
    throw new AppError(400, "INVALID_PHONE", "Please enter a valid 10-digit mobile number.", { phone: "Enter a valid 10-digit mobile number" });
  }
  const storage = getStorage();
  const files = photos.map((p) => ({ mimeType: p.mimeType, buffer: Buffer.from(p.base64Data, "base64"), small: p.smallBase64 ? Buffer.from(p.smallBase64, "base64") : undefined }));
  files.forEach((f, i) => {
    try {
      storage.validateFile(f.mimeType, f.buffer.length, f.buffer);
      if (f.small) storage.validateFile(f.mimeType, f.small.length, f.small);
    } catch (err) {
      throw new AppError(400, "INVALID_UPLOAD", `Photo ${i + 1} was not accepted.`, { photos: `Photo ${i + 1}: ${(err as Error).message}` });
    }
  });
  const keys: string[] = [];
  try {
    for (const f of files) keys.push(await storage.uploadPrivate(f));
    const row = await prisma.propertySubmission.create({
      data: { ...plain, phone, email: email || null, userId, consentAt: new Date(), amenitiesJson: JSON.stringify(amenities), imagesJson: JSON.stringify(keys) },
    });
    await tellReviewers("A property was sent in for review", `${row.title}, ${row.locationName}`);
    return { reference: reference(row.id) };
  } catch (err) {
    await removePhotos(keys);
    throw err;
  }
}

/** Short enough to read out on the phone; staff see the same one. */
const reference = (id: string) => `SUB-${id.slice(-6).toUpperCase()}`;

type Row = PropertySubmission & { reviewedBy: { name: string } | null; listing: { id: string; referenceId: string; status: string } | null };
const include = { reviewedBy: { select: { name: true } }, listing: { select: { id: true, referenceId: true, status: true } } } as const;
/** Storage keys stay on the server; the screen asks for photo 0, 1, 2. */
const toStaff = ({ imagesJson, amenitiesJson, userId, ...row }: Row) => ({
  ...row,
  reference: reference(row.id),
  hasAccount: Boolean(userId),
  amenities: parseList(amenitiesJson),
  photoCount: parseList(imagesJson).length,
});

export async function listSubmissions(status: string | undefined, page: number) {
  const limit = 20;
  const where = { status };
  const [rows, total, pending] = await Promise.all([
    // The longest-waiting owner comes first; closed ones show the latest first
    prisma.propertySubmission.findMany({ where, include, orderBy: { createdAt: status === "PENDING" ? "asc" : "desc" }, skip: (page - 1) * limit, take: limit }),
    prisma.propertySubmission.count({ where }),
    prisma.propertySubmission.count({ where: { status: "PENDING" } }),
  ]);
  return { items: rows.map(toStaff), total, pending, page, totalPages: Math.ceil(total / limit) };
}

export async function getSubmission(id: string) {
  const row = await prisma.propertySubmission.findUnique({ where: { id }, include });
  if (!row) throw notFound();
  return toStaff(row);
}

export async function readPhoto(id: string, index: number) {
  const row = await prisma.propertySubmission.findUnique({ where: { id }, select: { imagesJson: true } });
  const key = row && parseList(row.imagesJson)[index];
  if (!key) throw new AppError(404, "PHOTO_NOT_FOUND", "This photo was not found.");
  try {
    return await getStorage().readPrivate(key);
  } catch (err) {
    logger.error({ err, id, index }, "A private photo could not be read");
    throw new AppError(404, "PHOTO_NOT_FOUND", "This photo is no longer in storage.");
  }
}

/** Takes the submission for one reviewer, so two people cannot decide it at the same time. */
async function claim(id: string, status: "APPROVED" | "REJECTED", userId: string, reviewNote: string | null) {
  const { count } = await prisma.propertySubmission.updateMany({
    where: { id, status: "PENDING" },
    data: { status, reviewNote, reviewedById: userId, reviewedAt: new Date() },
  });
  if (count) return;
  if (!(await prisma.propertySubmission.count({ where: { id } }))) throw notFound();
  throw new AppError(409, "ALREADY_REVIEWED", "Someone has already reviewed this submission.");
}

/** Makes a draft listing. Staff still check it and publish it themselves. */
export async function approveSubmission(id: string, userId: string, note: string | null) {
  await claim(id, "APPROVED", userId, note);
  try {
    const s = await prisma.propertySubmission.findUniqueOrThrow({ where: { id } });
    const storage = getStorage();
    const images: string[] = [];
    let lost = 0;
    for (const key of parseList(s.imagesJson)) {
      const file = await storage.readPrivate(key).catch(() => null);
      const smallKey = smallPhoto(key);
      const small = smallKey ? await storage.readPrivate(smallKey).catch(() => null) : null;
      if (file) images.push((await storage.uploadBuffer({ ...file, small: small?.buffer, folder: "listings" })).url);
      else lost++;
    }
    const known = await prisma.location.findFirst({ where: { name: { equals: s.locationName, ...insensitive } }, select: { name: true } });
    const listing = await createListing(
      {
        title: s.title.length >= 5 ? s.title : `Property in ${s.locationName}`,
        description: [s.description, s.specifications].filter(Boolean).join("\n\n"),
        purpose: s.purpose, propertyType: s.propertyType, locationName: known?.name ?? s.locationName, address: s.address,
        pricePaise: s.pricePaise, priceUnit: s.priceUnit, areaValue: s.areaValue, areaUnit: s.areaUnit,
        bedrooms: s.bedrooms, bathrooms: s.bathrooms, amenities: parseList(s.amenitiesJson), images,
      } as z.infer<typeof createListingSchema>,
      userId,
      {
        source: "SUBMISSION",
        needsReview: true,
        reviewNotesJson: JSON.stringify([
          "Sent in by the owner. Confirm ownership, price and availability with them before publishing.",
          ...(s.address ? ["The owner gave an address. It shows on the website once published, so ask whether they agree."] : []),
          ...(lost ? [`${lost} of the owner's photos could not be read. Ask for them again.`] : []),
        ]),
      }
    );
    await prisma.propertySubmission.update({ where: { id }, data: { listingId: listing.id } });
    await audit(userId, "SUBMISSION_APPROVED", id, { listing: listing.referenceId });
    return { submission: await getSubmission(id), listingId: listing.id };
  } catch (err) {
    // Nobody should find an approved submission without its listing
    await prisma.propertySubmission.updateMany({ where: { id, listingId: null }, data: { status: "PENDING", reviewNote: null, reviewedById: null, reviewedAt: null } });
    throw err;
  }
}

export async function rejectSubmission(id: string, userId: string, note: string) {
  await claim(id, "REJECTED", userId, note);
  await audit(userId, "SUBMISSION_REJECTED", id);
  return getSubmission(id);
}

/** Removes the owner's details and private photos. A listing already made from it stays. */
export async function deleteSubmission(id: string, userId: string) {
  const row = await prisma.propertySubmission.findUnique({ where: { id }, select: { imagesJson: true } });
  if (!row) throw notFound();
  await prisma.propertySubmission.delete({ where: { id } });
  await removePhotos(parseList(row.imagesJson));
  await audit(userId, "SUBMISSION_DELETED", id);
}
