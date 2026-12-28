import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import express from "express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@tara/db";
import { errorHandler } from "../middleware/error.js";
import { searchFiles, website, type Draw } from "../website.js";
import { admin, as } from "./helpers.js";

const run = crypto.randomInt(100_000, 999_999);
const area = `Webpuram ${run}`;
const nasty = `Villa "A" $& </script><script>alert(${run})</script>`;
const dist = fs.mkdtempSync(path.join(os.tmpdir(), "tara-web-"));
type Made = { id: string; slug: string; referenceId: string };
let villa: Made;
let quiet: Made;
let draft: Made;
let article: { id: string; slug: string };
let site: express.Express;

/** The values a search engine or a link preview would read. */
async function read(url: string) {
  const res = await request(site).get(url);
  const pick = (re: RegExp) => re.exec(res.text)?.[1];
  const ld = pick(/<script type="application\/ld\+json" id="tara-json-ld">(.*?)<\/script>/s);
  return {
    res,
    status: res.status,
    title: pick(/<title>(.*?)<\/title>/s),
    description: pick(/<meta name="description" content="(.*?)"/),
    canonical: pick(/<link rel="canonical" href="(.*?)"/),
    image: pick(/<meta property="og:image" content="(.*?)"/),
    noindex: res.text.includes('<meta name="robots" content="noindex" />') && res.headers["x-robots-tag"] === "noindex",
    ld: ld ? (JSON.parse(ld) as Array<Record<string, unknown>>) : [],
  };
}

beforeAll(async () => {
  fs.mkdirSync(path.join(dist, "assets"), { recursive: true });
  fs.writeFileSync(path.join(dist, "index.html"), '<!doctype html><html><head><title>Old</title>\n<meta\n name="description"\n content="old" />\n</head><body><div id="root"></div></body></html>');
  fs.writeFileSync(path.join(dist, "assets", "app-1.js"), "plain");
  fs.writeFileSync(path.join(dist, "assets", "app-1.js.gz"), zlib.gzipSync("packed"));
  // Stands in for the website's own renderer (apps/web/src/server.tsx), and fails on one page
  const draw: Draw = async (url, data) => {
    if (url === "/terms") throw new Error("broken");
    return `<p>drawn ${data.map(([key]) => key.join(":")).join(" ")}</p>`;
  };
  site = express().use(searchFiles, website(dist, Promise.resolve(draw)), errorHandler);

  const staff = as(await admin());
  const add = async (body: object) => {
    const res = await staff("post", "/manage/listings", { locationName: area, propertyType: "VILLA", description: "A quiet home close to the lake and the park.", ...body });
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    return res.body.listing as Made;
  };
  villa = await add({ title: nasty, pricePaise: 3_20_00_000_00, areaValue: 300, areaUnit: "SQYD", images: ["/uploads/listings/1-ab-l.jpg"], status: "PUBLISHED" });
  quiet = await add({ title: `Quiet plot ${run}`, propertyType: "PLOT", pricePaise: 77_77_77_700, priceOnRequest: true, status: "PUBLISHED" });
  draft = await add({ title: `Hidden villa ${run}`, pricePaise: 1_00_00_000_00 });
  article = await prisma.article.create({ data: { slug: `lake-${run}`, title: `Lake life ${run}`, excerpt: "Living by the lake.", body: "Text", status: "PUBLISHED", publishedAt: new Date() } });
});
afterAll(async () => {
  await prisma.article.delete({ where: { id: article.id } });
  await prisma.listing.deleteMany({ where: { location: { name: area } } });
  await prisma.location.deleteMany({ where: { name: area } });
  fs.rmSync(dist, { recursive: true });
});

describe("pages as search engines and link previews see them", () => {
  it("describes a property in the HTML, and its text cannot break out", async () => {
    const page = await read(`/properties/${villa.slug}`);
    expect(page.status).toBe(200);
    expect(page.title).toBe(`Villa &quot;A&quot; $&amp; &lt;/script&gt;&lt;script&gt;alert(${run})&lt;/script&gt;, ${area} | The Hyderabad Properties`);
    expect(page.description).toContain(`₹3.2 crore. 300 sq yd. ${area}, Hyderabad. Reference ${villa.referenceId}`);
    expect(page.canonical).toMatch(new RegExp(`^https?://[^/]+/properties/${villa.slug}$`));
    expect(page.image).toMatch(/^https?:\/\/[^/]+\/uploads\/listings\/1-ab-l\.jpg$/);
    expect(page.res.text).not.toContain(`<script>alert(${run})`);
    expect(page.res.text.match(/<title>/g)).toHaveLength(1);
    expect(page.res.text.match(/name="description"/g)).toHaveLength(1);
    expect(page.ld[0]).toMatchObject({ "@type": "RealEstateListing", name: nasty, offers: { price: 32_000_000, priceCurrency: "INR" } });
    expect(page.ld[1]).toMatchObject({ "@type": "BreadcrumbList" });
    // The small copy is offered to phones
    expect(page.res.text).toContain('imagesrcset="/uploads/listings/1-ab-s.jpg 800w, /uploads/listings/1-ab-l.jpg 2000w"');
  });

  it("keeps a price on request, a missing photo and a draft to itself", async () => {
    const page = await read(`/properties/${quiet.slug}`);
    expect(page.description).toContain("Price on request");
    expect(page.image).toBeUndefined();
    expect(page.ld[0]).not.toHaveProperty("offers");
    expect(page.res.text).not.toContain("7777777");
    const hidden = await read(`/properties/${draft.slug}`);
    expect(hidden).toMatchObject({ status: 404, noindex: true, title: "Page not found | The Hyderabad Properties", ld: [] });
    expect(hidden.res.text).not.toContain("Hidden villa");
  });

  it("gives projects, articles and results pages their own details", async () => {
    const project = await read("/projects/lakeview-residency");
    expect(project).toMatchObject({ status: 200, noindex: false });
    expect(project.title).toContain("Lakeview Residency");
    expect((await read(`/news/${article.slug}`)).ld[0]).toMatchObject({ "@type": "Article", headline: `Lake life ${run}` });
    const results = await read(`/properties?propertyType=VILLA&location=${encodeURIComponent(area)}&sort=price_asc&minAreaSqft=5`);
    expect(results.title).toBe(`Luxury Villas for sale in ${area} | The Hyderabad Properties`);
    expect(results.canonical).toMatch(/\/properties\?propertyType=VILLA&amp;location=Webpuram\+\d+$/);
    // Words from the address never reach the title unless they name a real area
    expect((await read("/properties?location=Free+money")).title).toBe("Properties for sale in Hyderabad | The Hyderabad Properties");
    expect((await read("/properties?sort=nonsense")).status).toBe(200);
  });

  it("gives each builder a page, and lists it for search engines", async () => {
    const { locationId } = await prisma.project.findUniqueOrThrow({ where: { slug: "lakeview-residency" } });
    const row = { locationId, address: "Kokapet", propertyType: "APARTMENT", status: "ONGOING", approvals: "", description: "", minPricePaise: 0, maxPricePaise: 0, minAreaSqft: 0, maxAreaSqft: 0, configurations: "4 BHK" };
    const project = await prisma.project.create({ data: { ...row, slug: `web-tower-${run}`, name: `Web Tower ${run}`, developer: `Webpuram Homes ${run}` } });
    const url = `/builders/webpuram-homes-${run}`;
    const builder = await read(url);
    expect(builder).toMatchObject({ status: 200, noindex: false, title: `Webpuram Homes ${run} projects in Hyderabad | The Hyderabad Properties` });
    expect(builder.canonical?.endsWith(url)).toBe(true);
    expect(builder.description).toContain(`: Web Tower ${run}.`);
    expect((await request(site).get("/sitemap.xml")).text).toContain(`${url}<`);
    // Its page goes when its last project does
    await prisma.project.update({ where: { id: project.id }, data: { status: "ARCHIVED" } });
    expect((await read(url)).status).toBe(404);
    await prisma.project.delete({ where: { id: project.id } });
  });

  it("answers unknown addresses with 404 and keeps private pages out of search", async () => {
    for (const url of ["/nothing-here", "/properties/none", "/projects/none", "/builders/none", "/news/none", "/lp/none", "/__proto__", "/constructor"]) expect(await read(url), url).toMatchObject({ status: 404, noindex: true });
    for (const url of ["/crm/leads", "/login", "/favourites", "/share/some-token", "/visit-pass/some-id"]) expect(await read(url), url).toMatchObject({ status: 200, noindex: true, canonical: undefined });
    expect((await request(site).get("/assets/gone.js")).status).toBe(404);
    expect((await request(site).get("/%E0%A4%A")).status).toBe(400);
  });

  it("sends finished pages, and still answers when one cannot be drawn", async () => {
    const page = await request(site).get(`/properties/${villa.slug}`);
    expect(page.text).toContain(`<div id="root"><p>drawn catalogue listing-facets:SALE welcome listing:${villa.slug} listings:`);
    const failed = await request(site).get("/terms");
    expect(failed.status).toBe(200);
    expect(failed.text).toContain('<div id="root"></div>');
    expect((await request(site).get("/login")).text).toContain('<div id="root"></div>');
  });

  it("sends the packed copy of a script to browsers that accept it", async () => {
    const packed = await request(site).get("/assets/app-1.js").set("Accept-Encoding", "gzip");
    expect(packed.headers).toMatchObject({ "content-encoding": "gzip", "cache-control": "public, max-age=31536000, immutable" });
    expect(packed.headers["content-type"]).toContain("javascript");
    expect(packed.text).toBe("packed");
    expect((await request(site).get("/assets/app-1.js").set("Accept-Encoding", "identity")).text).toBe("plain");
  });
});

describe("files for search engines", () => {
  it("lists what is published and nothing else", async () => {
    const { text, headers } = await request(site).get("/sitemap.xml");
    expect(headers["content-type"]).toContain("application/xml");
    for (const part of [`/properties/${villa.slug}<`, `/news/${article.slug}<`, "/projects/lakeview-residency<", `/properties?location=${area.replace(" ", "+")}<`]) expect(text).toContain(part);
    expect(text).not.toContain(draft.slug);
    expect(text).not.toMatch(/\/(crm|login|share|visit-pass|lp|favourites)/);
  });
  it("gives AI assistants links to what is published", async () => {
    const { text } = await request(site).get("/llms.txt");
    expect(text).toMatch(new RegExp(`\\]\\(https?://[^/]+/properties/${villa.slug}\\)`));
    expect(text).not.toContain(draft.slug);
    expect(text).not.toContain("7777777");
  });
  it("lets search engines load what public pages need", async () => {
    const { text } = await request(site).get("/robots.txt");
    expect(text).toMatch(/Allow: \/api\/listings\n/);
    expect(text).toMatch(/Disallow: \/api\/\n/);
    expect(text).toMatch(/Sitemap: https?:\/\/[^/]+\/sitemap\.xml/);
  });
});
