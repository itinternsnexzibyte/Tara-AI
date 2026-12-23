import { Router } from "express";
import { z } from "zod";
import { Prisma, prisma } from "@tara/db";
import { MAX_FAVOURITES } from "@tara/shared";
import { requireSession } from "../../middleware/auth.js";
import { AppError, asyncHandler } from "../../middleware/error.js";

export const favouritesRouter: Router = Router();
const saveSchema = z.object({ listingIds: z.array(z.string().max(40)).min(1).max(MAX_FAVOURITES) });

/** Newest first. A saved listing that is sold or withdrawn keeps its place but is not public any more. */
async function savedBy(userId: string) {
  const rows = await prisma.favourite.findMany({
    where: { userId },
    select: { listingId: true, listing: { select: { status: true } } },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });
  const published = rows.filter((r) => r.listing.status === "PUBLISHED");
  return { listingIds: published.map((r) => r.listingId), unavailable: rows.length - published.length };
}

favouritesRouter.get("/favourites", requireSession, asyncHandler(async (req, res) => {
  res.json(await savedBy(req.user!.id));
}));

/** Saves one listing, or everything a guest had saved before signing in. Saving twice changes nothing. */
favouritesRouter.post("/favourites", requireSession, asyncHandler(async (req, res) => {
  const userId = req.user!.id;
  const { listingIds } = saveSchema.parse(req.body);
  const [wanted, already] = await Promise.all([
    prisma.listing.findMany({ where: { id: { in: listingIds }, status: "PUBLISHED" }, select: { id: true } }),
    prisma.favourite.findMany({ where: { userId }, select: { listingId: true } }),
  ]);
  const have = new Set(already.map((f) => f.listingId));
  const fresh = wanted.map((l) => l.id).filter((id) => !have.has(id));
  const room = MAX_FAVOURITES - have.size;
  if (fresh.length && room <= 0) {
    throw new AppError(409, "FAVOURITES_FULL", `You can save up to ${MAX_FAVOURITES} properties. Remove one to add another.`);
  }
  // The guest's list is newest first; saving it from the end keeps that order
  for (const listingId of fresh.slice(0, room).reverse()) {
    await prisma.favourite.create({ data: { userId, listingId } }).catch((err: unknown) => {
      // The same heart clicked in two tabs
      if (!(err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002")) throw err;
    });
  }
  res.json(await savedBy(userId));
}));

favouritesRouter.delete("/favourites/:listingId", requireSession, asyncHandler(async (req, res) => {
  await prisma.favourite.deleteMany({ where: { userId: req.user!.id, listingId: String(req.params.listingId) } });
  res.json(await savedBy(req.user!.id));
}));
