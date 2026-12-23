import { useQuery } from "@tanstack/react-query";
import { comparablePricePaise, formatListingPrice, formatPriceInr, type AreaUnit, type PriceUnit, type PropertyType } from "@tara/shared";
import { apiFetch } from "./api.js";

export interface Listing {
  id: string;
  slug: string;
  referenceId: string;
  title: string;
  description: string;
  purpose: "SALE" | "RENT";
  propertyType: PropertyType;
  location: { id: string; name: string; city: string } | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  pricePaise: number | null;
  priceUnit: PriceUnit;
  priceOnRequest: boolean;
  areaValue: number | null;
  areaUnit: AreaUnit;
  areaSqft: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  furnishing: string | null;
  facing: string | null;
  possession: string | null;
  amenities: string[];
  images: string[];
  floorPlans: string[];
  videoUrl: string | null;
  featured: boolean;
  verified: boolean;
}
export interface ListingPage {
  items: Listing[];
  total: number;
  page: number;
  totalPages: number;
}
type Counts<T = string> = Array<{ value: T; count: number }>;
export interface Facets {
  total: number;
  purposes: Counts;
  propertyTypes: Counts;
  locations: Counts;
  bedrooms: Counts<number>;
  bathrooms: Counts<number>;
  furnishings: Counts;
  facings: Counts;
  possessions: Counts;
  amenities: Counts;
  pricePaise: { min: number; max: number } | null;
  areaSqft: { min: number; max: number } | null;
}

export const TYPE_NAMES: Record<string, string> = {
  APARTMENT: "Apartments",
  VILLA: "Luxury Villas",
  INDEPENDENT_HOUSE: "Independent Houses",
  GATED_COMMUNITY: "Gated Community Homes",
  PLOT: "Open Plots",
  COMMERCIAL: "Commercial",
};
const ONE_OF: Record<string, string> = {
  APARTMENT: "Apartment",
  VILLA: "Villa",
  INDEPENDENT_HOUSE: "Independent house",
  GATED_COMMUNITY: "Gated community home",
  PLOT: "Open plot",
  COMMERCIAL: "Commercial",
  READY: "Ready to move",
  UNDER_CONSTRUCTION: "Under construction",
  SEMI_FURNISHED: "Semi-furnished",
};
/** NORTH_EAST becomes "North east". */
export const label = (value: string) => ONE_OF[value] ?? value.charAt(0) + value.slice(1).toLowerCase().replaceAll("_", " ");

const AREA_NAMES: Record<AreaUnit, string> = { SQFT: "sq ft", SQYD: "sq yd", ACRE: "acres" };
export const areaText = (l: Pick<Listing, "areaValue" | "areaUnit">) =>
  l.areaValue ? `${l.areaValue.toLocaleString("en-IN")} ${l.areaValue === 1 && l.areaUnit === "ACRE" ? "acre" : AREA_NAMES[l.areaUnit]}` : null;

/** The few facts that fit on a card. */
export const specs = (l: Listing) =>
  [l.bedrooms && `${l.bedrooms} BHK`, l.bathrooms && `${l.bathrooms} bath`, areaText(l), l.facing && `${label(l.facing)} facing`].filter((s): s is string => Boolean(s));

export const priceText = (l: Listing) => formatListingPrice(l);
/** A price per sq yd means little on its own, so the whole amount stands beside it. */
export function wholePrice(l: Listing): string | null {
  if (l.priceUnit !== "PER_SQYD" && l.priceUnit !== "PER_SQFT") return null;
  const total = comparablePricePaise(l);
  return total ? `About ${formatPriceInr(total)} in total` : null;
}

export const listingUrl = (l: Pick<Listing, "slug">) => `/properties/${l.slug}`;

export const useListings = (query: string, enabled = true) =>
  useQuery({
    queryKey: ["listings", query],
    queryFn: () => apiFetch<ListingPage>(`/api/listings?${query}`),
    enabled,
    // Keeps the last results on screen while the next ones load
    placeholderData: (previous) => previous,
  });

export const useFacets = (purpose: "SALE" | "RENT" = "SALE") =>
  useQuery({
    queryKey: ["listing-facets", purpose],
    queryFn: () => apiFetch<Facets>(`/api/listings/facets?purpose=${purpose}`),
    staleTime: 5 * 60_000,
  });
