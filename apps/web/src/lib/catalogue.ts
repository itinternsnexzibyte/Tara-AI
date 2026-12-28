import { useQuery } from "@tanstack/react-query";
import type { HeroTheme } from "@tara/ui";
import { apiFetch } from "./api.js";
import { useFacets } from "./listings.js";

export interface ProjectSummary {
  id: string;
  slug: string;
  name: string;
  location: { name: string; city: string };
  propertyType: string;
  status: string;
  developer: string | null;
  approvals: string;
  minPricePaise: number;
  configurations: string;
  images: string[];
  heroTheme: HeroTheme;
}

/** Every published project and location. The header, homepage and footer share one request. */
export const useCatalogue = () =>
  useQuery({
    queryKey: ["catalogue"],
    queryFn: () => apiFetch<{ items: ProjectSummary[]; locations: Array<{ id: string; name: string }> }>("/api/projects"),
  });

export const PROPERTY_TYPES = [
  { value: "APARTMENT", label: "Apartments", note: "Flats in gated and standalone communities" },
  { value: "VILLA", label: "Luxury Villas", note: "Independent homes in private enclaves" },
  { value: "PLOT", label: "Open Plots", note: "Land to build on or hold" },
  { value: "COMMERCIAL", label: "Commercial", note: "Office and retail space" },
] as const;

export const typeUrl = (type: string) => `/projects?propertyType=${type}`;
export const locationUrl = (name: string) => `/projects?location=${encodeURIComponent(name)}`;

/**
 * Where a property type or area should lead: to individual properties when some are listed, otherwise to
 * projects. `count` is what that page will show; zero means neither has any.
 */
export function useBrowse() {
  const facets = useFacets().data;
  const projects = useCatalogue().data;
  const pick = (listed: number, inProjects: number, listingsTo: string, projectsTo: string) =>
    listed || !inProjects
      ? { to: listingsTo, count: listed, noun: listed === 1 ? "property" : "properties" }
      : { to: projectsTo, count: inProjects, noun: inProjects === 1 ? "project" : "projects" };
  return {
    ready: Boolean(facets && projects),
    hasListings: Boolean(facets?.total),
    hasRentals: Boolean(facets?.purposes.some((p) => p.value === "RENT")),
    type: (value: string) =>
      pick(
        facets?.propertyTypes.find((t) => t.value === value)?.count ?? 0,
        projects?.items.filter((p) => p.propertyType === value).length ?? 0,
        `/properties?propertyType=${value}`,
        typeUrl(value)
      ),
    area: (name: string) =>
      pick(
        facets?.locations.find((l) => l.value === name)?.count ?? 0,
        projects?.items.filter((p) => p.location.name === name).length ?? 0,
        `/properties?location=${encodeURIComponent(name)}`,
        locationUrl(name)
      ),
    areas: [...new Set([...(facets?.locations.map((l) => l.value) ?? []), ...(projects?.locations.map((l) => l.name) ?? [])])].sort(),
    types: [...new Set([...(facets?.propertyTypes.map((t) => t.value) ?? []), ...(projects?.items.map((p) => p.propertyType) ?? [])])],
  };
}
