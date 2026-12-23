import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@tara/db";
import { mapWpProperty, noteDuplicates, htmlToText, type WpProperty } from "../modules/listings/wordpress.js";
import { admin, app, as, executive } from "./helpers.js";

const run = Date.now().toString(36);
const area = `Testarea ${run}`;
const RUPEE = 100;
const LAKH = 100_000 * RUPEE;
const base = { propertyType: "APARTMENT", locationName: area, description: "A property that only this test uses." };

let staff: ReturnType<typeof as>;
const get = (query: string) => request(app).get(`/api/listings?location=${encodeURIComponent(area)}${query}`);
const titles = (res: request.Response) => (res.body.items as Array<{ title: string }>).map((i) => i.title);

async function create(extra: object) {
  const res = await staff("post", "/manage/listings", { ...base, status: "PUBLISHED", ...extra });
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  return res.body.listing as { id: string; slug: string; referenceId: string };
}

beforeAll(async () => {
  staff = as(await admin());
  await create({ title: "Budget flat", pricePaise: 50 * LAKH, areaValue: 1000, bedrooms: 2, amenities: ["Lift"], facing: "EAST" });
  await create({ title: "Large flat", pricePaise: 150 * LAKH, areaValue: 2500, bedrooms: 4, amenities: ["Lift", "Pool"] });
  // 100 sq yd at ₹1 lakh each is ₹1 crore in total
  await create({ title: "Rated plot", propertyType: "PLOT", pricePaise: LAKH, priceUnit: "PER_SQYD", areaValue: 100, areaUnit: "SQYD" });
  await create({ title: "Rental flat", purpose: "RENT", pricePaise: 25_000 * RUPEE, areaValue: 1200, bedrooms: 2 });
  await create({ title: "Hidden price villa", propertyType: "VILLA", pricePaise: 900 * LAKH, priceOnRequest: true, areaValue: 5000, bedrooms: 5 });
});

afterAll(async () => {
  await prisma.listing.deleteMany({ where: { location: { name: area } } });
  await prisma.location.deleteMany({ where: { name: area } });
});

describe("public listings", () => {
  it("filters by type, rooms, amenity, facing and words", async () => {
    expect(titles(await get("&propertyType=PLOT,VILLA&sort=price_asc"))).toEqual(["Rated plot", "Hidden price villa"]);
    expect(titles(await get("&bedrooms=4&purpose=SALE")).sort()).toEqual(["Hidden price villa", "Large flat"]);
    expect(titles(await get("&amenities=Lift,Pool"))).toEqual(["Large flat"]);
    expect(titles(await get("&facing=EAST"))).toEqual(["Budget flat"]);
    expect(titles(await get("&q=large%20testarea"))).toEqual(["Large flat"]);
  });

  it("compares whole prices, keeps rents apart and puts hidden prices last", async () => {
    expect(titles(await get("&sort=price_asc"))).toEqual(["Budget flat", "Rated plot", "Large flat", "Hidden price villa"]);
    expect(titles(await get("&sort=price_desc"))).toEqual(["Large flat", "Rated plot", "Budget flat", "Hidden price villa"]);
    expect(titles(await get(`&minPricePaise=${90 * LAKH}&maxPricePaise=${110 * LAKH}`))).toEqual(["Rated plot"]);
    expect(titles(await get(`&purpose=RENT&maxPricePaise=${30_000 * RUPEE}`))).toEqual(["Rental flat"]);
  });

  it("never reveals a hidden price, on the listing or through a filter", async () => {
    const villa = (await get("&propertyType=VILLA")).body.items[0];
    expect(villa).toMatchObject({ pricePaise: null, priceOnRequest: true });
    expect(titles(await get(`&minPricePaise=${800 * LAKH}`))).toEqual([]);
    const detail = await request(app).get(`/api/listings/${villa.slug}`);
    expect(detail.status).toBe(200);
    expect(JSON.stringify(detail.body)).not.toContain(String(900 * LAKH));
  });

  it("pages without repeating or missing anything", async () => {
    const pages = await Promise.all([1, 2, 3].map((p) => get(`&limit=2&page=${p}`)));
    expect(pages[0]!.body).toMatchObject({ total: 5, totalPages: 3, page: 1, limit: 2 });
    expect(new Set(pages.flatMap(titles)).size).toBe(5);
  });

  it("counts what is published for the filter panel", async () => {
    const all = (await request(app).get("/api/listings/facets")).body;
    expect(all.locations).toContainEqual({ value: area, count: 5 });
    const rent = (await request(app).get("/api/listings/facets?purpose=RENT")).body;
    expect(rent.locations).toContainEqual({ value: area, count: 1 });
    expect(all.pricePaise.min).toBeGreaterThan(rent.pricePaise.min);
  });

  it("rejects values it does not know", async () => {
    for (const bad of ["&propertyType=CASTLE", "&sort=random", "&page=0", "&limit=1000", "&minPricePaise=abc"]) {
      expect((await get(bad)).status, bad).toBe(400);
    }
  });

  it("leaves the projects endpoint and its list of areas alone", async () => {
    const res = await request(app).get("/api/projects");
    expect(res.body.items.length).toBeGreaterThan(0);
    expect(res.body.locations.map((l: { name: string }) => l.name)).not.toContain(area);
  });
});

describe("managing listings", () => {
  it("keeps drafts private and lists what is missing before publishing", async () => {
    const draft = await staff("post", "/manage/listings", { title: "Unfinished flat", propertyType: "APARTMENT" });
    expect(draft.status).toBe(201);
    const { id, slug, referenceId } = draft.body.listing;
    expect(referenceId).toMatch(/^THP-\d{5}$/);
    expect((await request(app).get(`/api/listings/${slug}`)).status).toBe(404);

    const early = await staff("patch", `/manage/listings/${id}`, { status: "PUBLISHED" });
    expect(early.status).toBe(409);
    expect(Object.keys(early.body.fields).sort()).toEqual(["description", "locationName", "pricePaise"]);

    const ready = await staff("patch", `/manage/listings/${id}`, { status: "PUBLISHED", locationName: area, description: base.description, pricePaise: LAKH * 70 });
    expect(ready.status).toBe(200);
    expect(ready.body.listing.publishedAt).toBeTruthy();
    expect((await request(app).get(`/api/listings/${slug}`)).status).toBe(200);

    // A published listing cannot be edited into an incomplete one
    expect((await staff("patch", `/manage/listings/${id}`, { pricePaise: null })).status).toBe(409);
    await staff("patch", `/manage/listings/${id}`, { status: "ARCHIVED" });
    expect((await request(app).get(`/api/listings/${slug}`)).status).toBe(404);
    const log = await prisma.auditLog.findMany({ where: { entityId: id } });
    expect(log.map((l) => l.action).filter((a) => a === "LISTING_UPDATED")).toHaveLength(2);
  });

  it("does not publish an imported listing until someone has reviewed it", async () => {
    const row = await prisma.listing.create({
      data: {
        slug: `imported-${run}`, referenceId: `THP-IMP-${run}`, title: "Imported flat", propertyType: "APARTMENT", description: base.description,
        pricePaise: 60 * LAKH, needsReview: true, reviewNotesJson: '["Check the price"]', location: { connect: { name: area } },
      },
    });
    const blocked = await staff("patch", `/manage/listings/${row.id}`, { status: "PUBLISHED" });
    expect(blocked.status).toBe(409);
    expect(blocked.body.fields.reviewed).toBeTruthy();
    const queue = await staff("get", "/manage/listings?needsReview=true&limit=60");
    expect(queue.body.items.map((i: { id: string }) => i.id)).toContain(row.id);
    const done = await staff("patch", `/manage/listings/${row.id}`, { status: "PUBLISHED", reviewed: true });
    expect(done.body.listing).toMatchObject({ status: "PUBLISHED", needsReview: false, reviewNotes: [] });
  });

  it("recalculates the comparable price when only the size changes", async () => {
    const plot = await create({ title: "Resized plot", propertyType: "PLOT", pricePaise: LAKH, priceUnit: "PER_SQYD", areaValue: 100, areaUnit: "SQYD" });
    await staff("patch", `/manage/listings/${plot.id}`, { areaValue: 300 });
    const row = await prisma.listing.findUniqueOrThrow({ where: { id: plot.id } });
    expect(row).toMatchObject({ areaSqft: 2700, comparablePricePaise: 300 * LAKH });
  });

  it("is closed to guests, customers and staff without the permission", async () => {
    const email = `buyer-${run}@example.com`;
    const signup = await request(app).post("/api/auth/register").send({ name: "Test Buyer", email, password: "Buyer@12345", phone: "9848012345" });
    const customer = as(signup.body.accessToken);
    const sales = as(await executive());
    expect((await request(app).get("/api/manage/listings")).status).toBe(401);
    expect(signup.body.accessToken).toBeTruthy();
    for (const call of [customer, sales]) {
      expect((await call("get", "/manage/listings")).status).toBe(403);
      expect((await call("post", "/manage/listings", { ...base, title: "Not allowed" })).status).toBe(403);
    }
    await prisma.user.delete({ where: { email } });
  });

  it("refuses script addresses and unknown fields", async () => {
    const send = (extra: object) => staff("post", "/manage/listings", { ...base, title: "Bad input", ...extra });
    expect((await send({ images: ["javascript:alert(1)"] })).status).toBe(400);
    expect((await send({ images: ["//evil.example/x.jpg"] })).status).toBe(400);
    expect((await send({ slug: "facets" })).status).toBe(400);
    expect((await send({ needsReview: false })).status).toBe(400);
  });
});

describe("WordPress import rules", () => {
  const terms = {
    names: new Map([[1, "Open Plots"], [2, "Gated Community"], [3, "For Rent"], [4, "For Sale"], [5, "Hitech City"], [6, "Hyderabad"], [7, "Children&#8217;s play area"]]),
    areas: ["Kondapur", "Hitech City", "Gachibowli"],
  };
  const wp = (title: string, meta: object = {}, extra: object = {}): WpProperty => ({
    id: 42, slug: "a-slug", link: "", modified: "2021-05-01T00:00:00", title: { rendered: title },
    content: { rendered: "<p>A quiet home near the park.</p>" }, featured_media: 0, "property-types": [2], "property-statuses": [4],
    property_meta: Object.fromEntries(Object.entries({ price: "13500000", size: "2000", size_postfix: "SFT", bedrooms: "3", ...meta }).map(([k, v]) => [`REAL_HOMES_property_${k}`, v])),
    ...extra,
  });
  const map = (p: WpProperty) => {
    const r = mapWpProperty(p, terms);
    if ("skipped" in r) throw new Error(r.skipped);
    return r.listing;
  };

  it("maps a tidy property and writes a plain title", () => {
    const l = map(wp("3BHK @ 1.35Cr. KONDAPUR", { id: "EAST" }, { "property-features": [7] }));
    expect(l).toMatchObject({
      title: "3 BHK apartment in Kondapur", referenceId: "THP-42", locationName: "Kondapur", pricePaise: 1.35e9, priceUnit: "TOTAL",
      areaValue: 2000, areaUnit: "SQFT", facing: "EAST", amenities: ["Children's Play Area"],
    });
    expect(l.notes).toHaveLength(2);
  });

  it("reads a rate from the details and never treats it as a whole price", () => {
    const plot = wp("OPEN PLOT KONDAPUR", { price: "3200000", size: "1400", size_postfix: "SQ YARDS", bedrooms: "" }, { "property-types": [1] });
    plot.property_meta.REAL_HOMES_additional_details_list = [["PER SQUARE YARD", "320000"]];
    const l = map(plot);
    expect(l).toMatchObject({ propertyType: "PLOT", pricePaise: 320_000 * RUPEE, priceUnit: "PER_SQYD", areaUnit: "SQYD" });
    expect(l.notes.join()).toContain("The price field said");
  });

  it("drops an impossible price or size instead of guessing", () => {
    expect(map(wp("FLAT KONDAPUR", { price: "310000" })).pricePaise).toBeNull();
    expect(map(wp("FLAT KONDAPUR", { size: "3", size_postfix: "2095" })).areaValue).toBeNull();
    expect(map(wp("FLAT KONDAPUR", { size_postfix: "EAST" })).notes.join()).toContain("no unit");
  });

  it("flags titles that disagree with the fields", () => {
    const notes = map(wp("2BHK FLAT @ 69 LAKHS GACHIBOWLI", {}, { "property-cities": [6, 5] })).notes.join("\n");
    expect(notes).toContain("title advertises ₹69,00,000");
    expect(notes).toContain("title says 2 BHK");
    expect(notes).toContain("mentions Gachibowli, but it was filed under HITEC City");
    expect(map(wp("3 BHK KONDAPUR @6200 PER SFT")).notes).toHaveLength(2);
  });

  it("prices a rental per month", () => {
    expect(map(wp("RENT KONDAPUR", { price: "22000" }, { "property-statuses": [3] }))).toMatchObject({ purpose: "RENT", priceUnit: "PER_MONTH", pricePaise: 22_000 * RUPEE });
  });

  it("skips theme samples and finds double entries", () => {
    const sample = wp("Building", { address: "435 Southwest 12th Avenue, Miami, FL, USA" }, { content: { rendered: "Completely synergize niche markets" } });
    expect(mapWpProperty(sample, terms)).toHaveProperty("skipped");
    const a = map(wp("SAME FLAT KONDAPUR"));
    const b = { ...map(wp("SAME FLAT KONDAPUR")), legacyWpId: 43, referenceId: "THP-43" };
    noteDuplicates([a, b], new Map([[42, "SAME FLAT KONDAPUR"], [43, "Same flat, Kondapur"]]));
    expect([a.notes.at(-1), b.notes.at(-1)]).toEqual([expect.stringContaining("THP-43"), expect.stringContaining("THP-42")]);
  });

  it("turns markup into text that cannot become markup again", () => {
    expect(htmlToText("<script>x()</script><p>A &amp; B</p><ul><li>One</li><li>Two</li></ul>")).toBe("A & B\n\n- One\n- Two");
  });
});
