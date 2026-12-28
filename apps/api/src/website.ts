import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";
import zlib from "node:zlib";
import express, { Router, type Request, type Response } from "express";
import { prisma } from "@tara/db";
import {
  builderSeo,
  builderUrl,
  groupByBuilder,
  articleLd,
  breadcrumbLd,
  listingLd,
  listingQuerySchema,
  listingSeo,
  listingsQuery,
  organisationLd,
  PAGE_SEO,
  pageTitle,
  PROPERTY_TYPES,
  projectLd,
  projectSeo,
  resultsPath,
  resultsSeo,
  SITE_TITLE,
  smallPhoto,
} from "@tara/shared";
import { logger } from "./config.js";
import { publicWebUrl } from "./lib/providers.js";
import { AppError, asyncHandler } from "./middleware/error.js";
import { llmsText } from "./modules/ai-department/routes.js";
import { listArticles } from "./modules/articles/routes.js";
import { getFacets, getPublished, listPublished } from "./modules/listings/service.js";
import { getSetting } from "./modules/settings/service.js";
import { getProjectBySlugOrId, listProjects } from "./modules/projects/service.js";

const gzip = promisify(zlib.gzip);
const brotli = promisify(zlib.brotliCompress);
const DAY = 86_400;

interface Page {
  status?: number;
  title: string;
  description?: string;
  /** The one address search engines should keep. Pages without it are not meant to be found. */
  canonical?: string;
  image?: string | null;
  ogType?: string;
  jsonLd?: object[];
  /** The page's source file, so its code can load at the same time as the main script. */
  source?: string;
  /** The picture that fills the first screen, and the `sizes` its page gives it. */
  hero?: { url: string; sizes: string };
  /** Answers the page would otherwise ask the API for, under the keys its queries use. */
  data?: PageData;
  /** Pages the server does not draw: they arrive empty and the browser draws them. */
  inBrowserOnly?: boolean;
}
type PageData = Array<[key: unknown[], value: unknown]>;
export type Draw = (url: string, data: PageData, origin: string) => Promise<string>;

const PUBLIC = "src/features/public/";
const SOURCES: Record<string, string> = {
  "/": "HomeSections",
  "/projects": "ProjectsPage",
  "/about": "AboutPage",
  "/contact": "ContactPage",
  "/news": "NewsPages",
  "/faqs": "FaqPage",
  "/submit-your-property": "SubmitPropertyPage",
  "/post-your-requirement": "RequirementPage",
  "/privacy": "LegalPages",
  "/terms": "LegalPages",
  "/tara-ai": "LandingPage",
};
/** Pages for one person or for staff. They work, but search engines are asked to leave them out. */
const PRIVATE = /^\/(favourites|compare|login|signup|forgot-password|reset-password|design-system|admin|manager|my-day|crm(\/.*)?)$/;
const SHARED_IMAGE = "/images/projects/lakeview.jpg";
const notFound: Page = { status: 404, title: "Page not found" };

/** Turns "nothing published here" into a 404 page and lets real failures through. */
const orMissing = async (load: () => Promise<Page>): Promise<Page> => {
  try {
    return await load();
  } catch (err) {
    if (err instanceof AppError && err.statusCode === 404) return notFound;
    throw err;
  }
};
const list = (value: unknown): string[] => [value].flat().filter((v): v is string => typeof v === "string" && v !== "");

/** The menu, footer, search and opening form on every page need these. */
async function commonData(purpose = "SALE"): Promise<PageData> {
  const [catalogue, sale, welcome, chosen] = await Promise.all([listProjects({}), getFacets("SALE"), getSetting("welcome"), purpose === "SALE" ? null : getFacets(purpose)]);
  return [[["catalogue"], catalogue], [["listing-facets", "SALE"], sale], [["welcome"], welcome], ...(chosen ? [[["listing-facets", purpose], chosen] as PageData[number]] : [])];
}

/** One answer of GET /api/listings, or nothing when the address holds a value the API would refuse. */
async function results(query: URLSearchParams): Promise<PageData> {
  const values: Record<string, string | string[]> = {};
  for (const key of new Set(query.keys())) {
    const all = query.getAll(key);
    values[key] = all.length > 1 ? all : all[0]!;
  }
  const parsed = listingQuerySchema.safeParse(values);
  return parsed.success ? [[["listings", query.toString()], await listPublished(parsed.data)]] : [];
}

async function describe(pathname: string, query: Request["query"], address: URLSearchParams): Promise<Page> {
  const origin = publicWebUrl();
  if (pathname in PAGE_SEO && Object.hasOwn(PAGE_SEO, pathname)) {
    const seo = PAGE_SEO[pathname as keyof typeof PAGE_SEO];
    const home = pathname === "/";
    const data = pathname === "/tara-ai" ? [] : await commonData();
    if (pathname === "/projects" && !address.size) data.push([["projects-listing", ""], data[0]![1]]);
    if (pathname === "/news" && !address.size) data.push([["articles", 1], await listArticles(1)]);
    return {
      ...seo,
      canonical: pathname,
      data,
      inBrowserOnly: pathname === "/tara-ai",
      image: SHARED_IMAGE,
      source: SOURCES[pathname] && `${PUBLIC}${SOURCES[pathname]}.tsx`,
      hero: home ? { url: SHARED_IMAGE, sizes: "100vw" } : undefined,
      jsonLd: home || pathname === "/contact" ? [organisationLd(origin)] : [breadcrumbLd(origin, [["Home", "/"], [seo.title, pathname]])],
    };
  }
  if (pathname === "/properties") {
    const rent = query.purpose === "RENT";
    const types = list(query.propertyType).filter((t) => (PROPERTY_TYPES as readonly string[]).includes(t));
    const asked = list(query.location);
    // Only names that are on the website may appear in its titles
    const areas = asked.length
      ? (await prisma.location.findMany({ where: { name: { in: asked }, listings: { some: { status: "PUBLISHED" } } }, select: { name: true } })).map((l) => l.name)
      : [];
    const page = Math.max(1, Math.floor(Number(query.page)) || 1);
    const seo = resultsSeo({ rent, types, areas });
    const path = resultsPath({ rent, types, areas, page });
    return { ...seo, canonical: path, data: [...(await commonData(rent ? "RENT" : "SALE")), ...(await results(listingsQuery(address)))], image: SHARED_IMAGE, source: `${PUBLIC}PropertiesPage.tsx`, jsonLd: [breadcrumbLd(origin, [["Home", "/"], [seo.title, path]])] };
  }
  const [, section, slug, extra] = pathname.split("/");
  if (slug && extra === undefined) {
    if (section === "properties") {
      return orMissing(async () => {
        const listing = await getPublished(slug);
        const image = listing.images[0] ?? null;
        return {
          ...listingSeo(listing),
          canonical: `/properties/${listing.slug}`,
          // A property without photos never borrows a picture of somewhere else
          image,
          hero: image ? { url: image, sizes: "(min-width: 640px) 67vw, 100vw" } : undefined,
          source: `${PUBLIC}PropertyPage.tsx`,
          jsonLd: listingLd(origin, listing),
          data: [
            ...(await commonData()),
            [["listing", slug], { listing }],
            ...(await results(new URLSearchParams({ propertyType: listing.propertyType, purpose: listing.purpose, limit: "4" }))),
          ],
        };
      });
    }
    if (section === "projects") {
      return orMissing(async () => {
        const project = await getProjectBySlugOrId(slug);
        return {
          ...projectSeo(project),
          canonical: `/projects/${project.slug}`,
          image: project.images[0] ?? null,
          source: `${PUBLIC}ProjectDetailPage.tsx`,
          jsonLd: projectLd(origin, project),
          data: [...(await commonData()), [["project-detail", slug], { project }]],
        };
      });
    }
    if (section === "builders") {
      const data = await commonData();
      const { items } = data[0]![1] as Awaited<ReturnType<typeof listProjects>>;
      const group = groupByBuilder(items).find((g) => g.builder.slug === slug);
      if (!group) return notFound;
      const path = builderUrl(group.builder);
      return {
        ...builderSeo(group.builder, group.projects),
        canonical: path,
        image: SHARED_IMAGE,
        source: `${PUBLIC}BuilderPage.tsx`,
        jsonLd: [breadcrumbLd(origin, [["Home", "/"], [group.builder.name, path]])],
        data,
      };
    }
    if (section === "news") {
      const article = await prisma.article.findFirst({
        where: { slug, status: "PUBLISHED" },
        select: { id: true, slug: true, title: true, excerpt: true, coverImageUrl: true, category: true, publishedAt: true, body: true, updatedAt: true },
      });
      if (!article) return notFound;
      return {
        title: article.title,
        description: article.excerpt,
        canonical: `/news/${article.slug}`,
        image: article.coverImageUrl,
        ogType: "article",
        source: `${PUBLIC}NewsPages.tsx`,
        jsonLd: articleLd(origin, article),
        data: [...(await commonData()), [["article", slug], { article }]],
      };
    }
    if (section === "lp") {
      const page = await prisma.landingPage.findUnique({ where: { slug }, select: { title: true, subtitle: true, active: true, imagesJson: true } });
      if (!page?.active) return notFound;
      const images = JSON.parse(page.imagesJson || "[]") as string[];
      return { title: page.title, description: page.subtitle || undefined, image: images[0] ?? SHARED_IMAGE, source: `${PUBLIC}ExtensionPages.tsx` };
    }
    // The preview says nothing about whose list or visit it is
    if (section === "share") return { title: "A property shortlist for you", description: "Homes to look at together.", image: SHARED_IMAGE, source: `${PUBLIC}ExtensionPages.tsx` };
    if (section === "visit-pass") return { title: "Your site visit", description: "Time, place and directions.", image: SHARED_IMAGE, source: `${PUBLIC}VisitPassPage.tsx` };
  }
  if (PRIVATE.test(pathname)) return { title: /^\/(crm|admin|manager|my-day)/.test(pathname) ? "Staff" : SITE_TITLE };
  return notFound;
}

/**
 * Runs in a drawn page until its script has taken over. Taps, typing and form sends in that moment are kept and
 * carried out afterwards. Without this they would be lost, or a form could put a visitor's details in the address.
 */
const EARLY = `<script>(() => {
  const kept = [], events = [];
  let replaying = false;
  const on = (type, check) => {
    const run = (e) => { if (!replaying) check(e); };
    addEventListener(type, run, true);
    events.push([type, run]);
  };
  const hold = (e, later) => { e.preventDefault(); e.stopImmediatePropagation(); kept.push(later); };
  on("click", (e) => {
    const el = e.target.closest && e.target.closest("button, input[type=checkbox], input[type=radio], input[type=submit]");
    if (el) hold(e, () => el.click());
  });
  on("keydown", (e) => {
    // Closes what an earlier tap will open, so it has to keep its place among the taps
    if (e.key === "Escape" && kept.length) hold(e, () => (document.activeElement || document.body).dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })));
  });
  on("submit", (e) => hold(e, () => e.target.requestSubmit()));
  on("change", (e) => {
    const el = e.target;
    if (el.type === "file") kept.push(() => el.dispatchEvent(new Event("change", { bubbles: true })));
  });
  on("input", (e) => {
    const el = e.target, value = el.value;
    if (/^(checkbox|radio|file)$/.test(el.type) || value === undefined) return;
    kept.push(() => {
      el.value = "";
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value").set.call(el, value);
      for (const type of ["input", "change"]) el.dispatchEvent(new Event(type, { bubbles: true }));
    });
  });
  window.taraReady = () => {
    delete window.taraReady;
    // One at a time, so the page can take in each before the next. New ones queue up behind them
    const next = () => {
      const later = kept.shift();
      if (!later) return events.forEach(([type, run]) => removeEventListener(type, run, true));
      replaying = true;
      try { later(); } finally { replaying = false; setTimeout(next); }
    };
    setTimeout(next);
  };
})()</script>`;

const escape = (text: string) => text.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
/** JSON inside a script tag must not be able to close it. */
const inScript = (value: unknown) => JSON.stringify(value).replaceAll("<", "\\u003c").replaceAll("\u2028", "\\u2028").replaceAll("\u2029", "\\u2029");
const SAMPLE = /^(\/images\/projects\/[\w-]+)\.jpg$/;

function heroPreload({ url, sizes }: { url: string; sizes: string }): string {
  const sample = SAMPLE.exec(url)?.[1];
  if (sample) return `<link rel="preload" as="image" type="image/avif" imagesrcset="${[640, 828, 1344].map((w) => `${sample}-${w}.avif ${w}w`).join(", ")}" imagesizes="${sizes}" fetchpriority="high" />`;
  const small = smallPhoto(url);
  return `<link rel="preload" as="image" href="${escape(url)}"${small ? ` imagesrcset="${escape(small)} 800w, ${escape(url)} 2000w" imagesizes="${sizes}"` : ""} fetchpriority="high" />`;
}

interface ManifestEntry {
  file: string;
  src?: string;
  isEntry?: boolean;
  imports?: string[];
}
type Manifest = Record<string, ManifestEntry>;

/** Links that let the browser fetch fonts and the page's own code without waiting for the main script. */
function preloads(manifest: Manifest, source?: string): string {
  const fonts = Object.values(manifest)
    .map((e) => e.file)
    .filter((f) => /(manrope-latin-wght|cormorant-garamond-latin-500)-normal-[\w-]+\.woff2$/.test(f))
    .map((f) => `<link rel="preload" as="font" type="font/woff2" crossorigin href="/${f}" />`);
  const files = new Set<string>();
  const add = (key: string) => {
    const entry = manifest[key];
    if (!entry || entry.isEntry || files.has(entry.file)) return;
    files.add(entry.file);
    entry.imports?.forEach(add);
  };
  if (source) add(source);
  return [...fonts, ...[...files].map((f) => `<link rel="modulepreload" crossorigin fetchpriority="low" href="/${f}" />`)].join("\n    ");
}

function render(template: string, manifest: Manifest, page: Page, body: string): string {
  const origin = publicWebUrl();
  const title = escape(page.title === SITE_TITLE ? SITE_TITLE : pageTitle(page.title));
  const description = page.description && escape(page.description.slice(0, 300));
  const image = page.image && escape(page.image.startsWith("/") ? `${origin}${page.image}` : page.image);
  const url = page.canonical && escape(`${origin}${page.canonical}`);
  const head = [
    body && EARLY,
    page.hero && heroPreload(page.hero),
    preloads(manifest, page.source),
    url ? `<link rel="canonical" href="${url}" />` : `<meta name="robots" content="noindex" />`,
    `<meta property="og:site_name" content="${escape(SITE_TITLE)}" />`,
    `<meta property="og:type" content="${page.ogType ?? "website"}" />`,
    `<meta property="og:title" content="${title}" />`,
    description && `<meta property="og:description" content="${description}" />`,
    url && `<meta property="og:url" content="${url}" />`,
    image && `<meta property="og:image" content="${image}" />`,
    `<meta name="twitter:card" content="${image ? "summary_large_image" : "summary"}" />`,
    page.jsonLd && `<script type="application/ld+json" id="tara-json-ld">${inScript(page.jsonLd)}</script>`,
    page.data && `<script type="application/json" id="tara-data">${inScript(page.data)}</script>`,
  ].filter(Boolean);
  // Replacement functions, because "$&" in a property's title would otherwise be treated as an instruction
  return (body ? template.replace('<script type="module"', '<script type="module" fetchpriority="low"') : template) // a drawn page can be read before its script arrives
    .replace(/<title>.*?<\/title>/s, () => `<title>${title}</title>`)
    .replace(/\s*<meta\s+name="description"[^>]*>/is, () => (description ? `\n    <meta name="description" content="${description}" />` : ""))
    .replace("</head>", () => `  ${head.join("\n    ")}\n  </head>`)
    .replace('<div id="root"></div>', () => `<div id="root">${body}</div>`);
}

async function sendCompressed(req: Request, res: Response, body: string) {
  res.vary("Accept-Encoding");
  const how = req.acceptsEncodings("br", "gzip", "identity");
  if (how === "br") return void res.set("Content-Encoding", "br").send(await brotli(body, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5 } }));
  if (how === "gzip") return void res.set("Content-Encoding", "gzip").send(await gzip(body));
  res.send(body);
}

/** Every address search engines may keep. Drafts, sold properties and private links are never listed. */
async function sitemap(): Promise<string> {
  const origin = publicWebUrl();
  const [listings, projects, articles] = await Promise.all([
    prisma.listing.findMany({ where: { status: "PUBLISHED" }, select: { slug: true, updatedAt: true, propertyType: true, purpose: true, location: { select: { name: true } } }, orderBy: { slug: "asc" }, take: 45_000 }),
    prisma.project.findMany({ where: { status: { not: "ARCHIVED" } }, select: { slug: true, updatedAt: true, developer: true }, orderBy: { slug: "asc" } }),
    prisma.article.findMany({ where: { status: "PUBLISHED" }, select: { slug: true, updatedAt: true }, orderBy: { slug: "asc" } }),
  ]);
  const sale = listings.filter((l) => l.purpose === "SALE");
  const results = new Set([
    ...(listings.length ? ["/properties"] : []),
    ...(sale.length < listings.length ? [resultsPath({ rent: true, types: [], areas: [] })] : []),
    ...sale.map((l) => resultsPath({ rent: false, types: [l.propertyType], areas: [] })),
    ...sale.flatMap((l) => (l.location ? [resultsPath({ rent: false, types: [], areas: [l.location.name] })] : [])),
  ]);
  const url = (loc: string, updated?: Date) => `<url><loc>${escape(`${origin}${loc}`)}</loc>${updated ? `<lastmod>${updated.toISOString()}</lastmod>` : ""}</url>`;
  return [
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...Object.keys(PAGE_SEO).filter((p) => p !== "/news" || articles.length).map((p) => url(p)),
    ...[...results].map((p) => url(p)),
    ...listings.map((l) => url(`/properties/${l.slug}`, l.updatedAt)),
    ...projects.map((p) => url(`/projects/${p.slug}`, p.updatedAt)),
    ...groupByBuilder(projects).map((g) => url(builderUrl(g.builder))),
    ...articles.map((a) => url(`/news/${a.slug}`, a.updatedAt)),
    "</urlset>",
  ].join("\n");
}

export const searchFiles: Router = Router();
searchFiles.get(["/sitemap.xml", "/api/sitemap.xml"], asyncHandler(async (_req, res) => {
  res.type("application/xml").send(await sitemap());
}));
/**
 * Staff pages and private links are kept out with a "noindex" note on the page. Blocking them here would hide that
 * note, and a blocked address can still be listed. The open API must stay readable, or Google sees empty pages.
 */
searchFiles.get("/robots.txt", (_req, res) => {
  const open = ["listings", "projects", "articles", "public/ai-agent"].map((p) => `Allow: /api/${p}`);
  res.type("text/plain").send(["User-agent: *", ...open, "Disallow: /api/", "", `Sitemap: ${publicWebUrl()}/sitemap.xml`, ""].join("\n"));
});
searchFiles.get("/llms.txt", asyncHandler(async (_req, res) => {
  res.type("text/plain").send(await llmsText());
}));

/** The website's own program for drawing pages (apps/web/src/server.tsx), when it has been built. */
function pageRenderer(dist: string): Promise<Draw> | null {
  const program = path.join(dist, "..", "dist-server", "server.js");
  return fs.existsSync(program) ? import(pathToFileURL(program).href).then((m: { renderPage: Draw }) => m.renderPage) : null;
}

/** Serves the built website: its files as they are, and every page with its own title, preview and status. */
export function website(dist: string, draw = pageRenderer(dist)): Router {
  const router = Router();
  const template = fs.readFileSync(path.join(dist, "index.html"), "utf8");
  const manifestFile = path.join(dist, ".vite", "manifest.json");
  const manifest = fs.existsSync(manifestFile) ? (JSON.parse(fs.readFileSync(manifestFile, "utf8")) as Manifest) : {};

  draw?.catch((err: unknown) => logger.error({ err }, "The page renderer could not start; browsers will draw the pages"));
  /** The page as HTML, or nothing. A page that fails here still works, because the browser then draws it. */
  async function drawn(req: Request, page: Page): Promise<string> {
    if (!draw || !page.canonical || page.inBrowserOnly) return "";
    try {
      return await (await draw)(req.originalUrl, page.data ?? [], publicWebUrl());
    } catch (err) {
      logger.error({ err, path: req.path }, "A page could not be drawn on the server");
      return "";
    }
  }

  // The build stores a compressed copy beside every script and stylesheet
  router.get(/^\/(assets\/[\w.-]+|[\w-]+)\.(js|css|svg)$/, (req, res, next) => {
    const how = req.acceptsEncodings("br", "gzip");
    const ending = how === "br" ? ".br" : how === "gzip" ? ".gz" : "";
    res.vary("Accept-Encoding");
    if (ending && fs.existsSync(path.join(dist, `${req.path}${ending}`))) {
      res.type(path.extname(req.path)).set("Content-Encoding", how as string);
      req.url = `${req.path}${ending}`;
    }
    next();
  });
  router.use(
    express.static(dist, {
      index: false,
      setHeaders: (res, file) => {
        // Names in /assets change with their contents, so browsers may keep them for a year
        const kept = file.startsWith(path.join(dist, "assets")) ? `public, max-age=${365 * DAY}, immutable` : `public, max-age=${7 * DAY}`;
        res.setHeader("Cache-Control", kept);
      },
    })
  );
  router.get("*", (req, res, next) => {
    // A missing picture or script is an error, not a page
    if (/\.\w{2,5}$/.test(req.path) && !/^\/(crm|properties|projects|news)\//.test(req.path)) return void res.status(404).type("text/plain").send("Not found");
    const pathname = req.path.length > 1 ? req.path.replace(/\/+$/, "") || "/" : "/";
    (async () => {
      let page: Page;
      let readable = pathname;
      try {
        readable = decodeURIComponent(pathname);
      } catch {
        // A broken address matches no page below
      }
      try {
        page = await describe(readable, req.query, new URL(req.originalUrl, "http://localhost").searchParams);
        // What the API would have sent: dates become text, and empty fields disappear
        if (page.data) page.data = JSON.parse(JSON.stringify(page.data)) as PageData;
      } catch (err) {
        logger.error({ err, path: req.path }, "A page's details could not be read");
        page = { status: 503, title: SITE_TITLE };
      }
      res.status(page.status ?? 200).type("html").set("Cache-Control", "no-cache");
      if (!page.canonical) res.set("X-Robots-Tag", "noindex");
      await sendCompressed(req, res, render(template, manifest, page, await drawn(req, page)));
    })().catch(next);
  });
  return router;
}
