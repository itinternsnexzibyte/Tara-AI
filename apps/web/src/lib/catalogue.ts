import { useQuery } from "@tanstack/react-query";
import type { HeroTheme } from "@tara/ui";
import { apiFetch } from "./api.js";

export interface ProjectSummary {
  id: string;
  slug: string;
  name: string;
  location: { name: string; city: string };
  propertyType: string;
  status: string;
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
