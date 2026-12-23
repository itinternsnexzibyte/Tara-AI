import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@tara/db";
import { admin, app, as, newPhone } from "./helpers.js";

const run = Date.now().toString(36);
const area = `Savedarea ${run}`;
const emails = [`saver-${run}@example.com`, `other-${run}@example.com`];
const base = { propertyType: "VILLA", locationName: area, description: "A property that only this test uses.", status: "PUBLISHED", pricePaise: 9_00_00_000 };

let staff: ReturnType<typeof as>;
let saver: ReturnType<typeof as>;
let other: ReturnType<typeof as>;
let ids: string[];

const register = async (email: string) => {
  const res = await request(app).post("/api/auth/register").send({ name: "Saver", email, password: "Favourite@12345" });
  expect(res.status).toBe(201);
  return as(res.body.accessToken);
};
const add = async (title: string, extra: object = {}) => {
  const res = await staff("post", "/manage/listings", { ...base, title, ...extra });
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  return res.body.listing.id as string;
};

beforeAll(async () => {
  staff = as(await admin());
  [saver, other] = await Promise.all([register(emails[0]!), register(emails[1]!)]);
  ids = [await add("Quiet garden home"), await add("Riverside villa", { description: "It has a quiet garden at the back." }), await add("Hillside villa")];
});
afterAll(async () => {
  await prisma.user.deleteMany({ where: { email: { in: emails } } });
  await prisma.listing.deleteMany({ where: { location: { name: area } } });
  await prisma.location.deleteMany({ where: { name: area } });
});

describe("favourites", () => {
  it("needs an account", async () => {
    expect((await request(app).get("/api/favourites")).status).toBe(401);
    expect((await request(app).post("/api/favourites").send({ listingIds: ids })).status).toBe(401);
  });

  it("merges a guest's list without repeats, and ignores unknown and unpublished listings", async () => {
    const draft = await add("Draft villa", { status: "DRAFT" });
    await saver("post", "/favourites", { listingIds: [ids[2]] });
    const merged = await saver("post", "/favourites", { listingIds: [ids[0], ids[1], ids[2], draft, "made-up"] });
    expect(merged.status).toBe(200);
    expect(merged.body).toEqual({ listingIds: [ids[0], ids[1], ids[2]], unavailable: 0 });
    // The same heart clicked in two tabs at once
    const twice = await Promise.all([other("post", "/favourites", { listingIds: [ids[0]] }), other("post", "/favourites", { listingIds: [ids[0]] })]);
    expect(twice.map((r) => r.status)).toEqual([200, 200]);
    expect((await other("get", "/favourites")).body.listingIds).toEqual([ids[0]]);
  });

  it("removes only the caller's own favourite", async () => {
    await other("delete", `/favourites/${ids[1]}`);
    expect((await saver("get", "/favourites")).body.listingIds).toContain(ids[1]);
    expect((await saver("delete", `/favourites/${ids[1]}`)).body.listingIds).toEqual([ids[0], ids[2]]);
  });

  it("says when a saved property is no longer listed", async () => {
    await staff("patch", `/manage/listings/${ids[2]}`, { status: "SOLD" });
    expect((await saver("get", "/favourites")).body).toEqual({ listingIds: [ids[0]], unavailable: 1 });
    await staff("patch", `/manage/listings/${ids[2]}`, { status: "PUBLISHED" });
  });
});

describe("finding listings", () => {
  it("puts title matches before description matches", async () => {
    const res = await request(app).get(`/api/listings?sort=relevance&q=quiet&location=${encodeURIComponent(area)}`);
    expect(res.body.items.map((l: { id: string }) => l.id)).toEqual([ids[0], ids[1]]);
    expect(res.body).toMatchObject({ total: 2, totalPages: 1 });
    const second = await request(app).get(`/api/listings?sort=relevance&q=quiet&limit=1&page=2&location=${encodeURIComponent(area)}`);
    expect(second.body.items.map((l: { id: string }) => l.id)).toEqual([ids[1]]);
  });

  it("returns chosen listings by id, but never a draft", async () => {
    const draft = await add("Hidden villa", { status: "DRAFT" });
    const res = await request(app).get(`/api/listings?ids=${ids[0]},${ids[1]},${draft}`);
    expect(res.body.items.map((l: { id: string }) => l.id).sort()).toEqual([ids[0], ids[1]].sort());
  });
});

describe("enquiring about a listing", () => {
  const enquire = (extra: object) => request(app).post("/api/public/enquiries").send({ name: "Listing Buyer", phone: newPhone(), consentGranted: true, ...extra });

  it("tells staff which property it is about and the day they want to visit", async () => {
    const res = await enquire({ listingId: ids[0], message: "Is it negotiable?", preferredVisitDate: "2027-02-10" });
    expect(res.status).toBe(201);
    const { body } = await staff("get", `/leads/${res.body.lead.id}`);
    expect(body.lead).toMatchObject({ propertyType: "VILLA", preferredLocation: area });
    const listing = await prisma.listing.findUniqueOrThrow({ where: { id: ids[0] } });
    expect(body.lead.aiSummary).toBe(`About ${listing.referenceId}: Quiet garden home\nWould like to visit on 2027-02-10\nIs it negotiable?`);
    await prisma.lead.delete({ where: { id: res.body.lead.id } });
  });

  it("does not confirm that a draft exists", async () => {
    const draft = await add("Secret villa", { status: "DRAFT" });
    expect((await enquire({ listingId: draft })).status).toBe(400);
    expect((await enquire({ listingId: "made-up" })).status).toBe(400);
  });
});
