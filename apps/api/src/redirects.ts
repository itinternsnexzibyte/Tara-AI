import { Router } from "express";
import { prisma } from "@tara/db";

/** Pages of the old WordPress website that have an equivalent here. Its template demo pages do not, and give a 404. */
const PAGES: Record<string, string> = {
  "submit-your-proprty": "/submit-your-property", // spelled this way on the old website
  "contact-us": "/contact",
  "about-us": "/about",
  "login-register": "/login",
  "edit-profile": "/favourites",
  dashboard: "/favourites",
  agents: "/about",
  agencies: "/about",
  faq: "/faqs",
  feed: "/news",
  "stay-home-save-life-the-hyderabad-property": "/news",
  "hyderabad-properties-updates": "/news",
  property: "/properties",
  "property-search": "/properties",
  "properties-grid": "/properties",
  "properties-list": "/properties",
  "half-map-layout": "/properties",
  "grid-layout-full-width": "/properties",
  "list-layout-full-width": "/properties",
  "2-columns-gallery": "/properties",
  "3-columns-gallery": "/properties",
  "4-columns-gallery": "/properties",
};
const TYPES: Record<string, string> = {
  apartment: "APARTMENT",
  "standalone-apartment": "APARTMENT",
  "gated-community": "GATED_COMMUNITY",
  "independent-house": "INDEPENDENT_HOUSE",
  villa: "VILLA",
  "villa-in-gated-community": "VILLA",
  "open-plots": "PLOT",
  "commercial-properties": "COMMERCIAL",
  "office-space": "COMMERCIAL",
  "retail-shops-mall": "COMMERCIAL",
};
const slugOf = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

type Target = { to: string; permanent: boolean } | null;

async function targetFor(section: string, slug: string | undefined): Promise<Target> {
  if (!slug) return Object.hasOwn(PAGES, section) ? { to: PAGES[section]!, permanent: true } : null;
  switch (section) {
    case "property": {
      const row = await prisma.listing.findFirst({
        where: { status: "PUBLISHED", OR: [{ slug }, { slug: { startsWith: `${slug}-` }, legacyWpId: { not: null } }] },
        select: { slug: true, legacyWpId: true },
        orderBy: { slug: "asc" },
      });
      if (row && (row.slug === slug || row.slug === `${slug}-${row.legacyWpId}`)) return { to: `/properties/${row.slug}`, permanent: true };
      // Temporary, because the same address should lead to the property once staff publish it
      return { to: "/properties", permanent: false };
    }
    case "property-type":
      return { to: Object.hasOwn(TYPES, slug) ? `/properties?propertyType=${TYPES[slug]}` : "/properties", permanent: true };
    case "property-city": {
      const areas = await prisma.location.findMany({ where: { listings: { some: { status: "PUBLISHED" } } }, select: { name: true } });
      const area = areas.find((a) => slugOf(a.name) === slug);
      return area ? { to: `/properties?location=${encodeURIComponent(area.name)}`, permanent: true } : { to: "/properties", permanent: false };
    }
    case "property-status": {
      const rent = slug === "for-rent" && (await prisma.listing.count({ where: { purpose: "RENT", status: "PUBLISHED" } })) > 0;
      return { to: rent ? "/properties?purpose=RENT" : "/properties", permanent: slug !== "for-rent" };
    }
    case "property-feature":
      return { to: "/properties", permanent: true };
    case "category":
      return { to: "/news", permanent: true };
    default:
      return null;
  }
}

/** Sends visitors and search engines from old addresses to the matching new page, keeping campaign tags. */
export const oldSiteRedirects: Router = Router();
oldSiteRedirects.get(["/:section", "/:section/:slug"], (req, res, next) => {
  const { section, slug } = req.params as { section: string; slug?: string };
  targetFor(section.toLowerCase(), slug?.toLowerCase())
    .then((target) => {
      if (!target) return next();
      const [path, query] = target.to.split("?");
      const params = new URLSearchParams(query);
      for (const [k, v] of new URL(req.originalUrl, "http://localhost").searchParams) if (/^(utm_|gclid$|fbclid$)/.test(k)) params.append(k, v);
      const search = params.toString();
      res.redirect(target.permanent ? 301 : 302, `${path}${search ? `?${search}` : ""}`);
    })
    .catch(next);
});
