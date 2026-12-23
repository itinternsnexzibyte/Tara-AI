import http from "node:http";
import type { AddressInfo } from "node:net";
import request from "supertest";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@tara/db";
import { env } from "../config.js";
import { nextCallTime, runCallbacks, scheduleCallback } from "../modules/automation/callback.js";
import { admin, app, as, e164, executive, newPhone } from "./helpers.js";

const mutable = env as unknown as Record<string, string>;
const original = { ...mutable };
afterEach(() => Object.assign(mutable, original));

/** Stands in for the calling service, so that no test can ring anyone. */
const dialled: string[] = [];
let answer = 201;
const service = http.createServer((req, res) => {
  let body = "";
  req.on("data", (d) => (body += d));
  req.on("end", () => {
    dialled.push(JSON.parse(body).customer.number);
    res.writeHead(answer, { "Content-Type": "application/json" }).end(JSON.stringify(answer === 201 ? { id: `call-${dialled.length}` } : { message: "No credit" }));
  });
});
beforeAll(() => new Promise<void>((done) => void service.listen(0, "127.0.0.1", done)));
afterAll(() => new Promise<void>((done) => void service.close(() => done())));
const connect = () => Object.assign(mutable, { VOICE_API_KEY: "test", VOICE_ASSISTANT_ID: "test", VOICE_PHONE_NUMBER_ID: "test", VOICE_API_BASE_URL: `http://127.0.0.1:${(service.address() as AddressInfo).port}` });

const fill = (phone: string, extra: object = {}) =>
  request(app).post("/api/public/enquiries").send({ name: "Opening Form Visitor", phone, message: "3 BHK please", callback: true, consentGranted: true, ...extra });
const callbacks = (leadId: string) => prisma.followUp.findMany({ where: { leadId, title: { startsWith: "Call back: " } } });
/** 11:00 in India tomorrow, well inside calling hours. */
const NOON = new Date(`${new Date(Date.now() + 86_400_000).toISOString().slice(0, 10)}T11:00:00+05:30`);
const minutes = (n: number) => new Date(NOON.getTime() + n * 60_000);

describe("The website's opening form", () => {
  it("stores the visitor as a lead with consent and plans one urgent call", async () => {
    const phone = newPhone();
    const res = await fill(phone, { email: "visitor@example.com" });
    expect(res.status).toBe(201);
    const lead = await prisma.lead.findUniqueOrThrow({ where: { id: res.body.lead.id }, include: { consents: true } });
    expect(lead).toMatchObject({ name: "Opening Form Visitor", phone: e164(phone), email: "visitor@example.com", aiSummary: "3 BHK please" });
    expect(lead.consents).toMatchObject([{ channel: "ALL", granted: true, source: "Website opening form" }]);

    const [task, ...more] = await callbacks(lead.id);
    expect(more).toEqual([]);
    expect(task).toMatchObject({ channel: "VOICE", priority: "URGENT", status: "PENDING", ownerId: lead.ownerId, notes: "3 BHK please" });
    expect(task!.dueAt.toISOString()).toBe(res.body.callBy);
    const expected = await nextCallTime(5);
    expect(Math.abs(task!.dueAt.getTime() - expected.getTime())).toBeLessThan(60_000);
    expect(await prisma.notification.count({ where: { userId: lead.ownerId!, title: { startsWith: "Call Opening Form Visitor by" }, linkUrl: `/crm/leads/${lead.id}` } })).toBe(1);

    expect((await fill(phone)).body.callBy).toBe(res.body.callBy);
    expect(await callbacks(lead.id)).toHaveLength(1);
  });

  it("promises no call for other enquiries or people who opted out, and needs consent", async () => {
    const other = await fill(newPhone(), { callback: undefined });
    expect(other.body.callBy).toBeUndefined();
    expect(await callbacks(other.body.lead.id)).toEqual([]);
    expect((await fill(newPhone(), { consentGranted: false })).status).toBe(400);

    const phone = newPhone();
    const first = await fill(phone, { callback: undefined });
    await prisma.lead.update({ where: { id: first.body.lead.id }, data: { optedOut: true } });
    expect((await fill(phone)).body.callBy).toBeNull();
    expect(await callbacks(first.body.lead.id)).toEqual([]);
  });

  it("calls within five minutes in calling hours, and otherwise soon after they begin", async () => {
    const at = (time: string) => new Date(`2027-03-10T${time}:00+05:30`);
    for (const [now, call] of [["11:00", "2027-03-10T11:05"], ["03:00", "2027-03-10T09:35"], ["19:28", "2027-03-11T09:35"], ["23:50", "2027-03-11T09:35"]] as const) {
      expect((await nextCallTime(5, at(now))).toISOString(), now).toBe(new Date(`${call}:00+05:30`).toISOString());
    }
  });

  it("lets Tara dial once, before the five minutes are over", async () => {
    connect();
    const phone = newPhone();
    const made = await fill(phone, { callback: undefined });
    const lead = await prisma.lead.findUniqueOrThrow({ where: { id: made.body.lead.id } });
    expect(await scheduleCallback(lead, undefined, NOON)).toEqual(minutes(5));
    await runCallbacks(minutes(2));
    expect(dialled).not.toContain(e164(phone));
    await Promise.all([runCallbacks(minutes(4)), runCallbacks(minutes(4))]);
    expect(dialled.filter((n) => n === e164(phone))).toHaveLength(1);
    expect(await callbacks(lead.id)).toMatchObject([{ status: "COMPLETED", outcome: "Tara called" }]);
    expect(await prisma.call.count({ where: { leadId: lead.id, status: "QUEUED" } })).toBe(1);
    await prisma.followUp.updateMany({ where: { leadId: lead.id }, data: { createdAt: NOON } });
    // The same person sending the form again straight away is not rung again
    expect(await scheduleCallback(lead, undefined, minutes(6))).toBeNull();
  });

  it("gives a call that fails, or a foreign number, to the executive", async () => {
    connect();
    answer = 402;
    const lead = await prisma.lead.findUniqueOrThrow({ where: { id: (await fill(newPhone(), { callback: undefined })).body.lead.id } });
    await scheduleCallback(lead, "Evening is best", NOON);
    expect((await runCallbacks(minutes(4))).handedToStaff).toBeGreaterThanOrEqual(1);
    answer = 201;
    const [task] = await callbacks(lead.id);
    expect(task).toMatchObject({ status: "PENDING", deliveryStatus: "FAILED" });
    expect(task!.notes).toMatch(/^Evening is best\nTara could not call: /);
    expect(await prisma.notification.count({ where: { linkUrl: `/crm/leads/${lead.id}`, title: "Call Opening Form Visitor now" } })).toBe(1);

    const foreign = `+4477${newPhone().slice(0, 8)}`;
    const abroad = await fill(foreign);
    expect(abroad.status).toBe(201);
    await runCallbacks(new Date(Date.now() + 3 * 86_400_000));
    expect(dialled).not.toContain(foreign);
    expect(await callbacks(abroad.body.lead.id)).toMatchObject([{ status: "PENDING", deliveryStatus: null }]);
  });

  it("lets only those who manage settings change its text", async () => {
    const shown = async () => (await request(app).get("/api/public/welcome")).body;
    const before = await shown();
    expect(before).toMatchObject({ enabled: true, headline: "The Hyderabad Properties", note: "" });
    const next = { enabled: false, headline: "New homes in Kokapet", note: "" };
    expect((await as(await executive())("put", "/settings/welcome", next)).status).toBe(403);
    const call = as(await admin());
    expect((await call("put", "/settings/welcome", next)).status).toBe(200);
    expect(await shown()).toEqual(next);
    await call("put", "/settings/welcome", before);
  });
});
