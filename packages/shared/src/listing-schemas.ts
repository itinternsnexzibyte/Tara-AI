import { z } from "zod";
import {
  AREA_UNITS,
  FACINGS,
  FURNISHINGS,
  LISTING_PURPOSES,
  LISTING_SORTS,
  LISTING_STATUSES,
  MAX_FAVOURITES,
  POSSESSIONS,
  PRICE_UNITS,
  PROPERTY_TYPES,
} from "./constants.js";
import { ARTICLE_CATEGORIES, ARTICLE_STATUSES, MAX_SUBMISSION_PHOTOS, PHOTO_TYPES } from "./listings.js";

// Kept apart from listings.ts so that the public website does not have to load the validation library
const webUrl = z.string().trim().max(500).regex(/^(https?:\/\/|\/(?!\/))/, "Enter a full web address");

const listingFields = z.object({
  title: z.string().trim().min(5).max(160),
  slug: z.string().trim().min(2).max(160).regex(/^[a-z0-9-]+$/).refine((s) => s !== "facets", "This address is reserved"),
  description: z.string().trim().max(8000),
  purpose: z.enum(LISTING_PURPOSES),
  propertyType: z.enum(PROPERTY_TYPES),
  status: z.enum(LISTING_STATUSES),
  locationName: z.string().trim().min(2).max(120).nullable(),
  address: z.string().trim().max(300).nullable(),
  latitude: z.number().min(-90).max(90).nullable(),
  longitude: z.number().min(-180).max(180).nullable(),
  pricePaise: z.number().int().positive().nullable(),
  priceUnit: z.enum(PRICE_UNITS),
  priceOnRequest: z.boolean(),
  areaValue: z.number().positive().max(1_000_000).nullable(),
  areaUnit: z.enum(AREA_UNITS),
  bedrooms: z.number().int().min(0).max(50).nullable(),
  bathrooms: z.number().int().min(0).max(50).nullable(),
  furnishing: z.enum(FURNISHINGS).nullable(),
  facing: z.enum(FACINGS).nullable(),
  possession: z.enum(POSSESSIONS).nullable(),
  amenities: z.array(z.string().trim().min(1).max(80).regex(/^[^"\\]+$/)).max(60),
  images: z.array(webUrl).max(60),
  floorPlans: z.array(webUrl).max(20),
  videoUrl: webUrl.nullable(),
  featured: z.boolean(),
  verified: z.boolean(),
  projectId: z.string().nullable(),
});

export const createListingSchema = listingFields
  .partial()
  .required({ title: true, propertyType: true })
  .strict();

/** `reviewed: true` records that a person has checked an imported or submitted listing. */
export const updateListingSchema = listingFields.omit({ slug: true }).partial().extend({ reviewed: z.literal(true).optional() }).strict();

/** The small copy of a photo, made by the browser that sends it. */
export const smallBase64 = z.string().min(1).max(2_000_000).optional();
const base64File = z.string().min(1).max(7_000_000, "Each photo can be up to 5 MB");

export const listingMediaSchema = z.object({
  kind: z.enum(["images", "floorPlans"]),
  mimeType: z.enum([...PHOTO_TYPES, "application/pdf"]),
  base64Data: z.string().min(1).max(14_000_000),
  smallBase64,
});

/** An owner's property. It waits for staff and is never public by itself. */
export const submissionSchema = z
  .object({
    ownerName: z.string().trim().min(2, "Please enter your name").max(120),
    phone: z.string().trim().min(10, "Enter a valid mobile number").max(20),
    email: z.string().trim().email("Enter a valid email").max(200).optional().or(z.literal("")),
    title: z.string().trim().min(5, "Give the property a short title").max(160),
    purpose: z.enum(LISTING_PURPOSES).default("SALE"),
    propertyType: z.enum(PROPERTY_TYPES, { errorMap: () => ({ message: "Choose the kind of property" }) }),
    locationName: z.string().trim().min(2, "Enter the area").max(120),
    address: z.string().trim().max(300).optional(),
    pricePaise: z.number().int().positive("Enter a price above zero").max(1e14).optional(),
    priceUnit: z.enum(PRICE_UNITS).default("TOTAL"),
    areaValue: z.number().positive("Enter a size above zero").max(1_000_000).optional(),
    areaUnit: z.enum(AREA_UNITS).default("SQFT"),
    bedrooms: z.number().int().min(0).max(50).optional(),
    bathrooms: z.number().int().min(0).max(50).optional(),
    description: z.string().trim().min(20, "Write at least a sentence about the property").max(4000),
    specifications: z.string().trim().max(2000).default(""),
    amenities: z.array(z.string().trim().min(1).max(80).regex(/^[^"\\]+$/)).max(40).default([]),
    photos: z.array(z.object({ mimeType: z.enum(PHOTO_TYPES), base64Data: base64File, smallBase64 })).max(MAX_SUBMISSION_PHOTOS).default([]),
    consentGranted: z.literal(true, { errorMap: () => ({ message: "Please tick this so that we may contact you" }) }),
  })
  .strict()
  .refine((s) => (s.purpose === "RENT") === (s.priceUnit === "PER_MONTH"), { message: "Rent is per month, a sale price is not", path: ["priceUnit"] });

export const articleSchema = z
  .object({
    title: z.string().trim().min(5).max(160),
    excerpt: z.string().trim().max(300).default(""),
    body: z.string().trim().max(40_000).default(""),
    category: z.enum(ARTICLE_CATEGORIES).default("NEWS"),
    coverImageUrl: webUrl.nullable().default(null),
  })
  .strict();
export const updateArticleSchema = z
  .object({
    title: articleSchema.shape.title,
    excerpt: z.string().trim().max(300),
    body: z.string().trim().max(40_000),
    category: z.enum(ARTICLE_CATEGORIES),
    coverImageUrl: webUrl.nullable(),
    status: z.enum(ARTICLE_STATUSES),
  })
  .partial()
  .strict();

/** "VILLA,PLOT" or a repeated parameter becomes a list. */
const list = <T extends z.ZodTypeAny>(item: T, max = 30) =>
  z.preprocess(
    (v) => (v === undefined || v === "" ? undefined : (Array.isArray(v) ? v : [v]).flatMap((x) => String(x).split(",")).map((x) => x.trim()).filter(Boolean)),
    z.array(item).max(max).optional()
  );
const optionalNumber = z.preprocess((v) => (v === "" ? undefined : v), z.coerce.number().nonnegative().finite().optional());

export const listingQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  /** Only these listings, for the favourites and compare pages. */
  ids: list(z.string().max(40), MAX_FAVOURITES),
  purpose: z.preprocess((v) => (v === "" ? undefined : v), z.enum(LISTING_PURPOSES).optional()),
  propertyType: list(z.enum(PROPERTY_TYPES)),
  location: list(z.string().max(120)),
  minPricePaise: optionalNumber,
  maxPricePaise: optionalNumber,
  bedrooms: optionalNumber,
  bathrooms: optionalNumber,
  minAreaSqft: optionalNumber,
  maxAreaSqft: optionalNumber,
  furnishing: list(z.enum(FURNISHINGS)),
  facing: list(z.enum(FACINGS)),
  possession: z.preprocess((v) => (v === "" ? undefined : v), z.enum(POSSESSIONS).optional()),
  amenities: list(z.string().max(80)),
  featured: z.enum(["true", "false"]).optional(),
  sort: z.enum(LISTING_SORTS).default("newest"),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(60).default(12),
});
export type ListingQuery = z.infer<typeof listingQuerySchema>;

export const manageListingQuerySchema = listingQuerySchema.extend({
  status: list(z.enum(LISTING_STATUSES)),
  needsReview: z.enum(["true", "false"]).optional(),
});
