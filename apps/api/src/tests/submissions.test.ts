import fs from "node:fs";
import path from "node:path";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@tara/db";
import { admin, app, as, e164, executive, newPhone } from "./helpers.js";

const run = Date.now().toString(36);
const area = `Ownerarea ${run}`;
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
const photo = { mimeType: "image/png", base64Data: PNG.toString("base64") };
const privateDir = path.resolve(process.cwd(), "private-uploads");
const privateFiles = () => (fs.existsSync(privateDir) ? fs.readdirSync(privateDir) : []);
const before = new Set(privateFiles());
const made: string[] = [];

const property = (extra: object = {}) => ({
  ownerName: "Owner Person", phone: newPhone(), email: "owner@example.com", title: `Corner house ${run}`, propertyType: "INDEPENDENT_HOUSE",
  locationName: area, address: "12 Private Lane", pricePaise: 1_20_00_000_00, areaValue: 200, areaUnit: "SQYD", bedrooms: 3,
  description: "A quiet corner house with a small garden.", specifications: "Built in 2015", amenities: ["Garden"], photos: [photo, photo], consentGranted: true, ...extra,
});
const send = (body: object) => request(app).post("/api/public/submissions").send(body);
let staff: ReturnType<typeof as>;
let sales: ReturnType<typeof as>;
const submit = async (extra: object = {}) => {
  const body = property(extra);
  const res = await send(body);
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  const row = await prisma.propertySubmission.findFirstOrThrow({ where: { phone: e164(body.phone) } });
  return { id: row.id, phone: body.phone, keys: JSON.parse(row.imagesJson) as string[], reference: res.body.reference as string };
};

beforeAll(async () => {
  staff = as(await admin());
  sales = as(await executive());
});
afterAll(async () => {
  const listings = await prisma.listing.findMany({ where: { location: { name: area } } });
  for (const url of listings.flatMap((l) => JSON.parse(l.imagesJson) as string[]).concat(made)) fs.rmSync(path.join(process.cwd(), url), { force: true });
  await prisma.propertySubmission.deleteMany({ where: { locationName: { contains: run } } });
  await prisma.siteVisit.deleteMany({ where: { listing: { location: { name: area } } } });
  await prisma.listing.deleteMany({ where: { location: { name: area } } });
  await prisma.location.deleteMany({ where: { name: area } });
  await prisma.article.deleteMany({ where: { title: { contains: run } } });
  for (const f of privateFiles()) if (!before.has(f)) fs.rmSync(path.join(privateDir, f));
});

describe("owner submissions", () => {
  it("are stored for review with private photos, and never become public by themselves", async () => {
    const s = await submit();
    expect(s.reference).toMatch(/^SUB-[A-Z0-9]{6}$/);
    expect(s.keys).toHaveLength(2);
    expect(fs.existsSync(path.join(privateDir, s.keys[0]!))).toBe(true);
    for (const url of [`/uploads/${s.keys[0]}`, `/uploads/../private-uploads/${s.keys[0]}`, `/uploads/%2e%2e/private-uploads/${s.keys[0]}`, `/private-uploads/${s.keys[0]}`]) {
      const res = await request(app).get(url).buffer(true);
      expect(Buffer.compare(Buffer.isBuffer(res.body) ? res.body : Buffer.from(res.text ?? ""), PNG), url).not.toBe(0);
    }
    expect((await request(app).get(`/api/manage/submissions/${s.id}/photos/0`)).status).toBe(401);
    expect((await sales("get", `/manage/submissions/${s.id}/photos/0`)).status).toBe(403);
    expect((await sales("get", "/manage/submissions")).status).toBe(403);
    expect((await sales("post", `/manage/submissions/${s.id}/approve`)).status).toBe(403);
    const seen = await staff("get", `/manage/submissions/${s.id}/photos/1`);
    expect(seen.headers["content-type"]).toBe("image/png");
    expect(Buffer.compare(seen.body, PNG)).toBe(0);
    expect((await staff("get", `/manage/submissions/${s.id}/photos/2`)).status).toBe(404);
    const shown = (await staff("get", `/manage/submissions/${s.id}`)).body.submission;
    expect(shown).toMatchObject({ status: "PENDING", photoCount: 2, phone: e164(s.phone), reference: s.reference });
    expect(JSON.stringify(shown)).not.toContain(s.keys[0]);
    expect((await request(app).get(`/api/listings?q=${run}`)).body.total).toBe(0);
    expect(await prisma.notification.count({ where: { title: "A property was sent in for review", body: { contains: run } } })).toBeGreaterThan(0);
  });

  it("refuse bad details and files, and keep nothing from a refused one", async () => {
    const count = privateFiles().length;
    const fake = { mimeType: "image/png", base64Data: Buffer.from("<script>alert(1)</script>").toString("base64") };
    const cases: Array<[object, string]> = [
      [{ consentGranted: false }, "consentGranted"],
      [{ phone: "98480 extension" }, "phone"],
      [{ description: "Nice" }, "description"],
      [{ purpose: "RENT" }, "priceUnit"],
      [{ photos: [photo, fake] }, "photos"],
      [{ photos: Array(11).fill(photo) }, "photos"],
    ];
    for (const [extra, field] of cases) {
      const res = await send(property(extra));
      expect(res.status, field).toBe(400);
      expect(Object.keys(res.body.fields), field).toContain(field);
    }
    expect((await send(property({ photos: [{ mimeType: "image/svg+xml", base64Data: "PHN2Zz4=" }] }))).status).toBe(400);
    expect((await send(property({ status: "APPROVED" }))).status).toBe(400);
    expect(privateFiles()).toHaveLength(count);
  });

  it("become one draft listing when approved, even if two people approve together", async () => {
    const s = await submit();
    const both = await Promise.all([staff("post", `/manage/submissions/${s.id}/approve`), staff("post", `/manage/submissions/${s.id}/approve`)]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 409]);
    const { listingId } = both.find((r) => r.status === 200)!.body;
    const { listing } = (await staff("get", `/manage/listings/${listingId}`)).body;
    expect(listing).toMatchObject({ status: "DRAFT", source: "SUBMISSION", needsReview: true, submissionId: s.id, areaSqft: 1800, amenities: ["Garden"] });
    expect(listing.description).toContain("Built in 2015");
    expect(listing.images).toHaveLength(2);
    expect(JSON.stringify(listing)).not.toContain(s.phone);
    expect((await request(app).get(`/api/listings/${listing.slug}`)).status).toBe(404);
    // Still has to be checked by a person before it can go live
    expect((await staff("patch", `/manage/listings/${listingId}`, { status: "PUBLISHED" })).status).toBe(409);
    expect((await staff("patch", `/manage/listings/${listingId}`, { status: "PUBLISHED", reviewed: true })).status).toBe(200);
    const live = (await request(app).get(`/api/listings/${listing.slug}`)).body.listing;
    expect(JSON.stringify(live)).not.toMatch(/Owner Person|owner@example|submissionId/);
    expect((await staff("post", `/manage/submissions/${s.id}/reject`, { note: "Too late" })).status).toBe(409);
  });

  it("can be declined with a reason, and deleted with their photos", async () => {
    const s = await submit();
    expect((await staff("post", `/manage/submissions/${s.id}/reject`, { note: "" })).status).toBe(400);
    const res = await staff("post", `/manage/submissions/${s.id}/reject`, { note: "Outside the areas we cover" });
    expect(res.body.submission).toMatchObject({ status: "REJECTED", reviewNote: "Outside the areas we cover" });
    expect((await sales("delete", `/manage/submissions/${s.id}`)).status).toBe(403);
    expect((await staff("delete", `/manage/submissions/${s.id}`)).status).toBe(200);
    expect(fs.existsSync(path.join(privateDir, s.keys[0]!))).toBe(false);
    expect((await staff("get", `/manage/submissions/${s.id}`)).status).toBe(404);
  });

  it("are part of erasing a customer's data", async () => {
    const s = await submit();
    const lead = await staff("post", "/leads", { name: "Owner Person", phone: s.phone, consentGranted: true });
    const { eraseLead, exportLeadData } = await import("../modules/admin/privacy.js");
    expect((await exportLeadData(lead.body.lead.id)).submissions).toHaveLength(1);
    const adminUser = await prisma.user.findFirstOrThrow({ where: { email: "admin@tarahomes.in" } });
    await eraseLead(lead.body.lead.id, adminUser.id);
    expect(await prisma.propertySubmission.count({ where: { id: s.id } })).toBe(0);
    expect(fs.existsSync(path.join(privateDir, s.keys[0]!))).toBe(false);
  });
});

describe("listing photos", () => {
  it("are added by staff who manage listings only", async () => {
    const { listing } = (await staff("post", "/manage/listings", { title: "Media test home", propertyType: "VILLA", locationName: area })).body;
    const up = (body: object) => staff("post", `/manage/listings/${listing.id}/media`, body);
    expect((await sales("post", `/manage/listings/${listing.id}/media`, { kind: "images", ...photo })).status).toBe(403);
    await up({ kind: "images", ...photo });
    const second = await up({ kind: "images", ...photo });
    expect(second.status).toBe(201);
    expect(second.body.listing.images).toHaveLength(2);
    expect((await up({ kind: "images", mimeType: "application/pdf", base64Data: "JVBERg==" })).status).toBe(400);
    expect((await request(app).get(second.body.listing.images[0])).status).toBe(200);
  });
});

describe("visits to an individual property", () => {
  const enquire = (body: object) => request(app).post("/api/public/enquiries").send({ name: "Visit Buyer", consentGranted: true, ...body });
  const soon = new Date(Date.now() + 9 * 86_400_000).toISOString().slice(0, 10);
  const visitsOf = (id: string) => prisma.siteVisit.findMany({ where: { leadId: id } });

  it("are requested with a listing enquiry and show on the visit pass", async () => {
    const { listing } = (await staff("post", "/manage/listings", { title: "Visit test home", propertyType: "VILLA", locationName: area, description: "A home used by the visit test.", pricePaise: 9_00_00_000, status: "PUBLISHED" })).body;
    const phone = newPhone();
    const { lead } = (await enquire({ phone, listingId: listing.id, preferredVisitDate: soon })).body;
    await enquire({ phone, listingId: listing.id, preferredVisitDate: soon });
    const visits = await visitsOf(lead.id);
    expect(visits).toHaveLength(1);
    expect(visits[0]).toMatchObject({ status: "REQUESTED", listingId: listing.id, projectId: null });
    expect(visits[0]!.slotAt.toISOString()).toBe(`${soon}T05:30:00.000Z`);
    const pass = await request(app).get(`/api/public/visit-pass/${visits[0]!.id}`);
    expect(pass.body.project).toMatchObject({ name: "Visit test home", address: `${area}, Hyderabad` });
    const row = (await staff("get", "/site-visits")).body.items.find((v: { id: string }) => v.id === visits[0]!.id);
    expect(row.listing).toMatchObject({ title: "Visit test home", referenceId: listing.referenceId });
    const detail = (await staff("get", `/leads/${lead.id}`)).body.lead;
    expect(detail.activities.map((a: { payloadJson: string }) => a.payloadJson).join()).toContain(`/properties/${listing.slug}`);
    // Every page that lists visits has to cope with one that has no project
    for (const p of ["/notifications", "/dashboard/executive", "/dashboard/admin"]) expect((await staff("get", p)).status, p).not.toBe(500);
  });

  it("keep the date of a general enquiry, and need a place before they are confirmed", async () => {
    const { lead } = (await enquire({ phone: newPhone(), preferredVisitDate: soon })).body;
    const [visit] = await visitsOf(lead.id);
    expect(visit).toMatchObject({ projectId: null, listingId: null, status: "REQUESTED" });
    expect((await request(app).get(`/api/public/visit-pass/${visit!.id}`)).status).toBe(200);
    expect((await staff("patch", `/site-visits/${visit!.id}`, { status: "CONFIRMED" })).body.code).toBe("PLACE_REQUIRED");
    const project = await prisma.project.findFirstOrThrow();
    expect((await staff("patch", `/site-visits/${visit!.id}`, { projectId: project.id })).status).toBe(200);
    const slotAt = new Date(Date.now() + (400 + Math.floor(Math.random() * 3000)) * 86_400_000).toISOString();
    expect((await staff("patch", `/site-visits/${visit!.id}`, { slotAt })).status).toBe(200);
    expect((await staff("patch", `/site-visits/${visit!.id}`, { status: "CONFIRMED" })).status).toBe(200);
    // A date that has passed is kept in the history but books nothing
    const late = (await enquire({ phone: newPhone(), preferredVisitDate: "2020-01-01" })).body.lead;
    expect(await visitsOf(late.id)).toHaveLength(0);
  });

  it("can be booked by staff for a listing, but not for nothing", async () => {
    const listing = await prisma.listing.findFirstOrThrow({ where: { location: { name: area } } });
    const lead = (await staff("post", "/leads", { name: "Booked Buyer", phone: newPhone(), consentGranted: true })).body.lead;
    const slotAt = new Date(Date.now() + (4000 + Math.floor(Math.random() * 3000)) * 86_400_000).toISOString();
    expect((await staff("post", "/site-visits", { leadId: lead.id, slotAt })).status).toBe(400);
    expect((await staff("post", "/site-visits", { leadId: lead.id, slotAt, listingId: "nope" })).status).toBe(400);
    expect((await staff("post", "/site-visits", { leadId: lead.id, slotAt, listingId: listing.id })).status).toBe(201);
  });
});

describe("articles", () => {
  it("stay private until published, and need content first", async () => {
    const title = `Buying a plot ${run}`;
    expect((await sales("post", "/manage/articles", { title })).status).toBe(403);
    const { article } = (await staff("post", "/manage/articles", { title })).body;
    const again = (await staff("post", "/manage/articles", { title })).body.article;
    expect(again.slug).toBe(`${article.slug}-2`);
    const patch = (body: object) => staff("patch", `/manage/articles/${article.id}`, body);
    const early = await patch({ status: "PUBLISHED" });
    expect(early.status).toBe(409);
    expect(Object.keys(early.body.fields).sort()).toEqual(["body", "excerpt"]);
    expect((await request(app).get(`/api/articles/${article.slug}`)).status).toBe(404);
    expect((await patch({ body: "Check the title and the approved layout. ".repeat(3), excerpt: "What to check first.", status: "PUBLISHED" })).status).toBe(200);
    expect((await request(app).get(`/api/articles/${article.slug}`)).body.article.title).toBe(title);
    const cover = await staff("post", `/manage/articles/${article.id}/media`, photo);
    made.push(cover.body.article.coverImageUrl);
    const listed = (await request(app).get("/api/articles")).body.items;
    expect(listed.some((a: { slug: string }) => a.slug === article.slug)).toBe(true);
    expect(JSON.stringify(listed)).not.toContain(again.slug);
    await patch({ status: "DRAFT" });
    expect((await request(app).get(`/api/articles/${article.slug}`)).status).toBe(404);
  });
});
