import { Router } from "express";
import { z } from "zod";
import {
  createListingSchema,
  LISTING_PURPOSES,
  listingMediaSchema,
  listingQuerySchema,
  manageListingQuerySchema,
  updateListingSchema,
} from "@tara/shared";
import { requireAuth } from "../../middleware/auth.js";
import { asyncHandler } from "../../middleware/error.js";
import { requirePermission } from "../access/permissions.js";
import {
  addListingMedia,
  createListing,
  getFacets,
  getForStaff,
  getPublished,
  listForStaff,
  listPublished,
  updateListing,
} from "./service.js";

export const listingsRouter: Router = Router();

// Public: published listings only, for everyone, staff included
listingsRouter.get("/listings", asyncHandler(async (req, res) => {
  res.json(await listPublished(listingQuerySchema.parse(req.query)));
}));

listingsRouter.get("/listings/facets", asyncHandler(async (req, res) => {
  const { purpose } = z.object({ purpose: z.enum(LISTING_PURPOSES).optional() }).parse(req.query);
  res.json(await getFacets(purpose));
}));

listingsRouter.get("/listings/:slug", asyncHandler(async (req, res) => {
  res.json({ listing: await getPublished(String(req.params.slug)) });
}));

// Staff
listingsRouter.get("/manage/listings", requireAuth, requirePermission("listings.view"), asyncHandler(async (req, res) => {
  res.json(await listForStaff(manageListingQuerySchema.parse(req.query)));
}));

listingsRouter.get("/manage/listings/:id", requireAuth, requirePermission("listings.view"), asyncHandler(async (req, res) => {
  res.json({ listing: await getForStaff(String(req.params.id)) });
}));

listingsRouter.post("/manage/listings", requireAuth, requirePermission("listings.manage"), asyncHandler(async (req, res) => {
  res.status(201).json({ listing: await createListing(createListingSchema.parse(req.body), req.user!.id) });
}));

listingsRouter.post("/manage/listings/:id/media", requireAuth, requirePermission("listings.manage"), asyncHandler(async (req, res) => {
  res.status(201).json({ listing: await addListingMedia(String(req.params.id), listingMediaSchema.parse(req.body), req.user!.id) });
}));

listingsRouter.patch("/manage/listings/:id", requireAuth, requirePermission("listings.manage"), asyncHandler(async (req, res) => {
  res.json({ listing: await updateListing(String(req.params.id), updateListingSchema.parse(req.body), req.user!.id) });
}));
