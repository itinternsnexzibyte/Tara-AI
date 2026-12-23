import type { AREA_UNITS, PRICE_UNITS } from "./constants.js";
import { formatPriceInr } from "./format.js";

export type PriceUnit = (typeof PRICE_UNITS)[number];
export type AreaUnit = (typeof AREA_UNITS)[number];

export const SQFT_PER: Record<AreaUnit, number> = { SQFT: 1, SQYD: 9, ACRE: 43_560 };

export function areaToSqft(value?: number | null, unit: AreaUnit = "SQFT"): number | null {
  return value && value > 0 ? Math.round(value * SQFT_PER[unit]) : null;
}

/**
 * The figure that filters and sorting use: the whole price for a sale, the monthly amount for a rental.
 * A hidden price stays out of it, so a price filter cannot reveal it.
 */
export function comparablePricePaise(l: {
  pricePaise?: number | null;
  priceUnit: PriceUnit;
  priceOnRequest?: boolean;
  areaSqft?: number | null;
}): number | null {
  if (!l.pricePaise || l.priceOnRequest) return null;
  if (l.priceUnit === "TOTAL" || l.priceUnit === "PER_MONTH") return l.pricePaise;
  if (!l.areaSqft) return null;
  return Math.round(l.pricePaise * (l.priceUnit === "PER_SQYD" ? l.areaSqft / SQFT_PER.SQYD : l.areaSqft));
}

const PRICE_SUFFIX: Record<PriceUnit, string> = {
  TOTAL: "",
  PER_SQYD: " per sq yd",
  PER_SQFT: " per sq ft",
  PER_MONTH: " per month",
};

export function formatListingPrice(l: { pricePaise?: number | null; priceUnit: PriceUnit; priceOnRequest?: boolean }): string {
  if (!l.pricePaise || l.priceOnRequest) return "Price on request";
  // Rates and rents are quoted in full rupees; only whole prices read better in lakh and crore
  return l.priceUnit === "TOTAL"
    ? formatPriceInr(l.pricePaise)
    : `₹${Math.round(l.pricePaise / 100).toLocaleString("en-IN")}${PRICE_SUFFIX[l.priceUnit]}`;
}

export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const MAX_SUBMISSION_PHOTOS = 10;
export const SUBMISSION_STATUSES = ["PENDING", "APPROVED", "REJECTED"] as const;
export const ARTICLE_CATEGORIES = ["NEWS", "MARKET_INSIGHT", "GUIDE"] as const;
export const ARTICLE_STATUSES = ["DRAFT", "PUBLISHED", "ARCHIVED"] as const;

/** What the results page asks the API for. The server asks the same before it draws the page. */
export function listingsQuery(address: URLSearchParams): URLSearchParams {
  const query = new URLSearchParams(address);
  query.delete("view");
  query.set("purpose", address.get("purpose") === "RENT" ? "RENT" : "SALE");
  query.set("sort", address.get("sort") ?? (address.get("q") ? "relevance" : "newest"));
  return query;
}
