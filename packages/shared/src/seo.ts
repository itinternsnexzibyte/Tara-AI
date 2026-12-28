import { BUSINESS } from "./business.js";
import { formatAreaRange, formatPriceInr } from "./format.js";
import { formatListingPrice, type AreaUnit, type PriceUnit } from "./listings.js";

/**
 * What search engines and link previews are told about each page. The server writes it into the HTML it sends,
 * and the browser keeps it up to date while somebody moves between pages, so both read it from here.
 */
export const SITE_TITLE = BUSINESS.name;
export const pageTitle = (title: string) => `${title} | ${SITE_TITLE}`;

export const PAGE_SEO = {
  "/": {
    title: "Luxury Homes, Villas & Plots in Hyderabad",
    description: "Discover premium apartments, villas, open plots and commercial property across Hyderabad, with personal guidance from first visit to registration.",
  },
  "/projects": {
    title: "Projects in Hyderabad",
    description: "Residential and commercial projects across Hyderabad with their homes, prices and availability.",
  },
  "/about": {
    title: "About us",
    description: "The Hyderabad Properties is a real estate advisory in Madhapur that helps people buy, sell and rent property across Hyderabad.",
  },
  "/contact": {
    title: "Contact us",
    description: "Call, message or visit The Hyderabad Properties in Madhapur, or send an enquiry and book a site visit.",
  },
  "/news": {
    title: "News and market insights",
    description: "Notes on buying, selling and living in Hyderabad from The Hyderabad Properties.",
  },
  "/faqs": {
    title: "Common questions",
    description: "Answers about buying, renting and selling property in Hyderabad with The Hyderabad Properties.",
  },
  "/submit-your-property": {
    title: "Submit your property",
    description: "Sell or rent out your property in Hyderabad. Send the details and photos, and our team checks them with you before publishing.",
  },
  "/post-your-requirement": {
    title: "Post your requirement",
    description: "Tell us the kind of property, area and budget you have in mind, and an advisor will look for it in Hyderabad.",
  },
  "/privacy": { title: "Privacy policy", description: "What The Hyderabad Properties does with your details, and your rights." },
  "/terms": { title: "Terms and conditions", description: "The terms for using The Hyderabad Properties website." },
  "/tara-ai": {
    title: "Tara AI, the assistant behind the website",
    description: "Tara AI answers property questions in English and Telugu and helps the sales team follow up on every enquiry.",
  },
} as const satisfies Record<string, { title: string; description: string }>;

export const TYPE_NAMES: Record<string, string> = {
  APARTMENT: "Apartments",
  VILLA: "Luxury Villas",
  INDEPENDENT_HOUSE: "Independent Houses",
  GATED_COMMUNITY: "Gated Community Homes",
  PLOT: "Open Plots",
  COMMERCIAL: "Commercial",
};

interface Choice {
  rent: boolean;
  types: string[];
  areas: string[];
  page?: number;
}
/** The results page, for example "Luxury Villas for sale in Kokapet". */
export function resultsSeo({ rent, types, areas }: Choice) {
  const type = types.length === 1 ? types[0]! : "";
  const what = type === "COMMERCIAL" ? "Commercial property" : (TYPE_NAMES[type] ?? "Properties");
  const title = `${what} for ${rent ? "rent" : "sale"} in ${areas.length === 1 ? areas[0] : "Hyderabad"}`;
  return { title, description: `${title}. Compare prices, areas and details, and book a visit with ${SITE_TITLE}.` };
}
/** One type in one area is a page of its own for search engines; every other filter is a view of it. */
export function resultsPath({ rent, types, areas, page = 1 }: Choice): string {
  const q = new URLSearchParams();
  if (rent) q.set("purpose", "RENT");
  if (types.length === 1) q.set("propertyType", types[0]!);
  if (areas.length === 1) q.set("location", areas[0]!);
  if (page > 1) q.set("page", String(page));
  return `/properties${q.size ? `?${q}` : ""}`;
}

export interface SeoListing {
  slug: string;
  referenceId: string;
  title: string;
  description: string;
  purpose: string;
  propertyType: string;
  location: { name: string; city: string } | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  pricePaise: number | null;
  priceUnit: string;
  priceOnRequest: boolean;
  areaValue: number | null;
  areaUnit: string;
  bedrooms: number | null;
  bathrooms: number | null;
  images: string[];
  publishedAt?: string | Date | null;
}
const AREA_NAMES: Record<AreaUnit, string> = { SQFT: "sq ft", SQYD: "sq yd", ACRE: "acres" };
export const areaText = (l: { areaValue: number | null; areaUnit: string }) =>
  l.areaValue ? `${l.areaValue.toLocaleString("en-IN")} ${l.areaValue === 1 && l.areaUnit === "ACRE" ? "acre" : AREA_NAMES[l.areaUnit as AreaUnit]}` : null;
/** The address, area and city without repeating any of them. */
export const placeText = (l: Pick<SeoListing, "address" | "location">) =>
  [l.address, l.location?.name, l.location?.city].filter((p, i, all) => p && all.indexOf(p) === i).join(", ");

export function listingSeo(l: SeoListing) {
  const price = formatListingPrice({ ...l, priceUnit: l.priceUnit as PriceUnit });
  return {
    title: l.location ? `${l.title}, ${l.location.name}` : l.title,
    description: `${[price, areaText(l), placeText(l)].filter(Boolean).join(". ")}. Reference ${l.referenceId}.`,
  };
}

type Json = Record<string, unknown>;
const absolute = (origin: string, url: string) => (url.startsWith("/") ? `${origin}${url}` : url);
const context = { "@context": "https://schema.org" };
const postal = (street: string | null, area?: string, city = "Hyderabad") => ({
  "@type": "PostalAddress",
  ...(street ? { streetAddress: street } : {}),
  addressLocality: area ?? city,
  addressRegion: "Telangana",
  addressCountry: "IN",
});

export function organisationLd(origin: string): Json {
  return {
    ...context,
    "@type": "RealEstateAgent",
    "@id": `${origin}/#organisation`,
    name: BUSINESS.name,
    url: `${origin}/`,
    telephone: BUSINESS.phoneE164,
    email: BUSINESS.email,
    address: postal(BUSINESS.addressLines.slice(0, 2).join(", ")),
    geo: { "@type": "GeoCoordinates", ...BUSINESS.map },
    areaServed: "Hyderabad",
    sameAs: BUSINESS.social.map((s) => s.url),
  };
}

export function breadcrumbLd(origin: string, trail: Array<[name: string, path: string]>): Json {
  return {
    ...context,
    "@type": "BreadcrumbList",
    itemListElement: trail.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: `${origin}${path}` })),
  };
}

const PLACE_TYPE: Record<string, string> = { APARTMENT: "Apartment", VILLA: "House", INDEPENDENT_HOUSE: "House", GATED_COMMUNITY: "House" };
const UNIT_CODE: Record<string, string> = { SQFT: "FTK", SQYD: "YDK", ACRE: "ACR" };

/** Only facts that the page shows. A rate per sq yd is marked as a rate, never as the whole price. */
export function listingLd(origin: string, l: SeoListing): Json[] {
  const url = `${origin}/properties/${l.slug}`;
  const rupees = l.priceOnRequest || !l.pricePaise ? null : l.pricePaise / 100;
  const per = { PER_SQYD: { unitCode: "YDK" }, PER_SQFT: { unitCode: "FTK" }, PER_MONTH: { unitCode: "MON" } }[l.priceUnit];
  const type = TYPE_NAMES[l.propertyType];
  return [
    {
      ...context,
      "@type": "RealEstateListing",
      "@id": url,
      url,
      name: l.title,
      ...(l.description ? { description: l.description.slice(0, 500) } : {}),
      ...(l.images.length ? { image: l.images.slice(0, 5).map((i) => absolute(origin, i)) } : {}),
      ...(l.publishedAt ? { datePosted: new Date(l.publishedAt).toISOString() } : {}),
      identifier: l.referenceId,
      about: {
        "@type": PLACE_TYPE[l.propertyType] ?? "Place",
        name: l.title,
        address: postal(l.address, l.location?.name, l.location?.city),
        ...(l.latitude !== null && l.longitude !== null ? { geo: { "@type": "GeoCoordinates", latitude: l.latitude, longitude: l.longitude } } : {}),
        ...(PLACE_TYPE[l.propertyType]
          ? {
              ...(l.bedrooms ? { numberOfBedrooms: l.bedrooms } : {}),
              ...(l.bathrooms ? { numberOfBathroomsTotal: l.bathrooms } : {}),
              ...(l.areaValue ? { floorSize: { "@type": "QuantitativeValue", value: l.areaValue, unitCode: UNIT_CODE[l.areaUnit] } } : {}),
            }
          : {}),
      },
      ...(rupees
        ? {
            offers: {
              "@type": "Offer",
              url,
              priceCurrency: "INR",
              ...(per ? { priceSpecification: { "@type": "UnitPriceSpecification", price: rupees, priceCurrency: "INR", ...per } } : { price: rupees }),
              businessFunction: `http://purl.org/goodrelations/v1#${l.purpose === "RENT" ? "LeaseOut" : "Sell"}`,
              seller: { "@id": `${origin}/#organisation` },
            },
          }
        : {}),
    },
    breadcrumbLd(origin, [["Home", "/"], ["Properties", "/properties"], ...(type ? [[type, `/properties?propertyType=${l.propertyType}`] as [string, string]] : []), [l.title, `/properties/${l.slug}`]]),
  ];
}

export interface SeoProject {
  slug: string;
  name: string;
  description: string;
  address: string;
  location: { name: string; city: string };
  configurations: string;
  minAreaSqft: number;
  maxAreaSqft: number;
  minPricePaise: number;
  images: string[];
}
export function projectSeo(p: SeoProject) {
  return {
    title: `${p.name}, ${p.location.name}`,
    description: `${p.name} in ${p.location.name}: ${[p.configurations, formatAreaRange(p.minAreaSqft, p.maxAreaSqft), p.minPricePaise > 0 ? `from ${formatPriceInr(p.minPricePaise)}` : "price on request"].filter(Boolean).join(", ")}.`,
  };
}
export function projectLd(origin: string, p: SeoProject): Json[] {
  return [
    {
      ...context,
      "@type": "Residence",
      name: p.name,
      url: `${origin}/projects/${p.slug}`,
      description: p.description,
      ...(p.images.length ? { image: p.images.slice(0, 5).map((i) => absolute(origin, i)) } : {}),
      address: postal(p.address, p.location.name),
    },
    breadcrumbLd(origin, [["Home", "/"], ["Projects", "/projects"], [p.name, `/projects/${p.slug}`]]),
  ];
}

export interface SeoArticle {
  slug: string;
  title: string;
  excerpt: string;
  coverImageUrl: string | null;
  publishedAt: string | Date | null;
  updatedAt?: string | Date;
}
export function articleLd(origin: string, a: SeoArticle): Json[] {
  return [
    {
      ...context,
      "@type": "Article",
      headline: a.title,
      description: a.excerpt,
      url: `${origin}/news/${a.slug}`,
      ...(a.coverImageUrl ? { image: absolute(origin, a.coverImageUrl) } : {}),
      ...(a.publishedAt ? { datePublished: new Date(a.publishedAt).toISOString() } : {}),
      ...(a.updatedAt ? { dateModified: new Date(a.updatedAt).toISOString() } : {}),
      author: { "@id": `${origin}/#organisation` },
      publisher: { "@type": "Organization", name: BUSINESS.name, url: `${origin}/` },
    },
    breadcrumbLd(origin, [["Home", "/"], ["News", "/news"], [a.title, `/news/${a.slug}`]]),
  ];
}
