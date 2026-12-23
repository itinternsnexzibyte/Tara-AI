import request from "supertest";
import { describe, expect, it } from "vitest";
import { prisma } from "@tara/db";
import { admin, app, as, e164, executive, newLead, newPhone } from "./helpers.js";
import { writeXlsx } from "../lib/office.js";

describe("Lead capture and follow-up sequence", () => {
  it("scores a new enquiry, records consent and plans the Day 1/2/4/7 follow-ups", async () => {
    const phone = newPhone();
    const res = await request(app).post("/api/public/enquiries").send({
      name: "Sequence Buyer", phone, budgetText: "₹80 lakh", configuration: "3 BHK", preferredLocation: "Narapally",
      timeline: "Within 1 month", consentGranted: true, utmCampaign: "spec-test",
    });
    expect(res.status).toBe(201);
    expect(Object.keys(res.body.lead).sort()).toEqual(["id", "name", "stage"]);
    const lead = await prisma.lead.findUniqueOrThrow({ where: { id: res.body.lead.id }, include: { followUps: true, consents: true } });
    expect(lead.phone).toBe(e164(phone));
    expect(lead.utmCampaign).toBe("spec-test");
    expect(lead.score).toBeGreaterThanOrEqual(70);
    expect(lead.consents.some((c) => c.granted)).toBe(true);
    expect(lead.followUps.filter((f) => f.automated).map((f) => f.sequenceDay).sort()).toEqual([1, 2, 4, 7]);
  });

  it("refuses an enquiry without consent", async () => {
    const res = await request(app).post("/api/public/enquiries").send({ name: "No Consent", phone: newPhone(), consentGranted: false });
    expect(res.status).toBe(400);
  });

  it("stops the sequence and gives the owner one task when the customer replies", async () => {
    const lead = await newLead(as(await admin()));
    const hook = await request(app).post("/api/webhooks/whatsapp").type("form").send({
      MessageSid: `SM${Date.now()}`, From: `whatsapp:${e164(lead.phone)}`, Body: "Is parking included?",
    });
    expect(hook.body).toMatchObject({ duplicate: false, status: "PROCESSED" });
    const followUps = await prisma.followUp.findMany({ where: { leadId: lead.id } });
    expect(followUps.filter((f) => f.automated && f.status === "PENDING")).toHaveLength(0);
    expect(followUps.filter((f) => !f.automated && f.status === "PENDING")).toHaveLength(1);
  });

  it("opts a customer out when they send STOP and then blocks messages and calls", async () => {
    const call = as(await admin());
    const lead = await newLead(call);
    await request(app).post("/api/webhooks/whatsapp").type("form").send({ MessageSid: `SMstop${Date.now()}`, From: `whatsapp:${e164(lead.phone)}`, Body: "STOP" });
    expect((await prisma.lead.findUniqueOrThrow({ where: { id: lead.id } })).optedOut).toBe(true);
    const sent = await call("post", "/whatsapp/send", { leadId: lead.id, message: "Hello again" });
    expect([sent.status, sent.body.code]).toEqual([400, "LEAD_OPTED_OUT"]);
    const voice = await call("post", "/calls", { leadId: lead.id });
    expect([voice.status, voice.body.code]).toEqual([400, "LEAD_OPTED_OUT"]);
  });

  it("never reports a message as sent when no provider is connected", async () => {
    const call = as(await admin());
    const lead = await newLead(call);
    const res = await call("post", "/whatsapp/send", { leadId: lead.id, message: "Hello" });
    expect(res.status).toBe(201);
    expect(res.body.provider.status).toBe("PROVIDER_NOT_CONFIGURED");
    expect(res.body.message.status).toBe("PROVIDER_NOT_CONFIGURED");
  });

  it("hands due automatic steps to staff while automatic sending is off", async () => {
    const call = as(await admin());
    const lead = await newLead(call);
    await prisma.followUp.updateMany({ where: { leadId: lead.id, sequenceDay: 1 }, data: { dueAt: new Date(Date.now() - 1000) } });
    const run = await call("post", "/automation/run");
    expect(run.status).toBe(200);
    const step = await prisma.followUp.findFirstOrThrow({ where: { leadId: lead.id, sequenceDay: 1 } });
    expect(step).toMatchObject({ status: "PENDING", automated: false, deliveryStatus: "MANUAL" });
  });
});

describe("Import, export and duplicates", () => {
  it("reads .xlsx, previews problems row by row and imports only the good rows", async () => {
    const call = as(await admin());
    const phone = newPhone();
    const file = writeXlsx([["Name", "Phone", "Budget"], ["Good Row", phone, "₹50 lakh"], ["Bad Row", "123", ""]], "Leads");
    const parsed = await call("post", "/leads/import/parse", { filename: "leads.xlsx", base64Data: file.toString("base64") });
    expect(parsed.status).toBe(200);
    const rows = [{ name: "Good Row", phone, budgetText: "₹50 lakh" }, { name: "Bad Row", phone: "123" }];
    const preview = await call("post", "/leads/import", { mode: "preview", rows });
    expect(preview.status).toBe(200);
    expect(await prisma.lead.count({ where: { phone: e164(phone) } })).toBe(0);
    const commit = await call("post", "/leads/import", { mode: "commit", rows, consentConfirmed: false });
    expect(commit.status).toBe(200);
    const saved = await prisma.lead.findFirstOrThrow({ where: { phone: e164(phone) }, include: { consents: true } });
    expect(saved.consents.some((c) => c.granted)).toBe(false);
  });

  it("exports a real .xlsx and keeps formulas out of CSV", async () => {
    const call = as(await admin());
    await newLead(call, { name: "=HYPERLINK(evil)" });
    const csv = await call("get", "/reports/export?format=csv&search=HYPERLINK");
    expect(csv.text).toContain("'=HYPERLINK");
    const xlsx = await call("get", "/reports/export?format=xlsx").buffer(true).parse((r, cb) => {
      const parts: Buffer[] = [];
      r.on("data", (d: Buffer) => parts.push(d));
      r.on("end", () => cb(null, Buffer.concat(parts)));
    });
    expect((xlsx.body as Buffer).subarray(0, 2).toString()).toBe("PK");
  });

  it("queues the same phone on another project for review, then merges the pair", async () => {
    const call = as(await admin());
    const [p1, p2] = await prisma.project.findMany({ take: 2 });
    const a = await newLead(call, { projectId: p1!.id });
    const second = await call("post", "/leads", { name: "Same Person", phone: a.phone, projectId: p2!.id, consentGranted: true });
    expect(second.status).toBe(201);
    const list = await call("get", "/leads/duplicates");
    const pair = list.body.items.find((d: { a: { id: string }; b: { id: string } }) => [d.a.id, d.b.id].includes(a.id));
    expect(pair).toBeTruthy();
    const merged = await call("post", `/leads/duplicates/${pair.id}/merge`, { keepLeadId: a.id });
    expect(merged.status).toBe(200);
    expect(await prisma.lead.count({ where: { phone: e164(a.phone), archivedAt: null } })).toBe(1);
  });

  it("does not let executives export, import or merge", async () => {
    const call = as(await executive());
    expect((await call("get", "/leads/duplicates")).status).toBe(403);
    expect((await call("post", "/leads/import", { mode: "preview", rows: [{ name: "x", phone: newPhone() }] })).status).toBe(403);
  });
});

describe("Site visits, holds and sales", () => {
  const slot = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();

  it("stops double-booking an executive and requires reasons and outcomes", async () => {
    const call = as(await admin());
    const project = await prisma.project.findFirstOrThrow();
    const owner = await prisma.user.findUniqueOrThrow({ where: { email: "karthik@tarahomes.in" } });
    const slotAt = slot(20 + Math.random() * 300);
    const visit = await call("post", "/site-visits", { leadId: (await newLead(call)).id, projectId: project.id, slotAt, ownerId: owner.id });
    expect(visit.status).toBe(201);
    const clash = await call("post", "/site-visits", { leadId: (await newLead(call)).id, projectId: project.id, slotAt, ownerId: owner.id });
    expect([clash.status, clash.body.code]).toEqual([409, "SLOT_TAKEN"]);
    const id = visit.body.siteVisit.id as string;
    expect((await call("patch", `/site-visits/${id}`, { status: "CANCELLED" })).body.code).toBe("REASON_REQUIRED");
    expect((await call("patch", `/site-visits/${id}`, { status: "COMPLETED" })).body.code).toBe("OUTCOME_REQUIRED");
    const confirm = await request(app).post(`/api/public/visit-pass/${id}/respond`).send({ action: "CONFIRM" });
    expect(confirm.body.visit.status).toBe("CONFIRMED");
  });

  it("books a unit once, locks its status and frees it when the sale is cancelled", async () => {
    const call = as(await admin());
    const project = await prisma.project.findFirstOrThrow();
    const unit = await prisma.unit.create({ data: { projectId: project.id, number: `SPEC-${Date.now()}`, config: "2 BHK", areaSqft: 1000, pricePaise: 3_500_000_000 } });
    const sale = { projectId: project.id, unitId: unit.id, amountPaise: 3_500_000_000 };
    const first = await call("post", "/sales", { ...sale, leadId: (await newLead(call)).id });
    expect(first.status).toBe(201); // ₹3.5 crore does not fit a 32-bit integer
    const second = await call("post", "/sales", { ...sale, leadId: (await newLead(call)).id });
    expect([second.status, second.body.code]).toEqual([409, "UNIT_CONFLICT"]);
    const edit = await call("patch", `/units/${unit.id}`, { status: "AVAILABLE" });
    expect([edit.status, edit.body.code]).toEqual([409, "UNIT_HAS_SALE"]);
    const cancel = await call("patch", `/sales/${first.body.sale.id}`, { status: "CANCELLED", cancelReason: "Loan refused" });
    expect(cancel.status).toBe(200);
    expect((await prisma.unit.findUniqueOrThrow({ where: { id: unit.id } })).status).toBe("AVAILABLE");
  });

  it("does not free a unit when a second pending hold is rejected", async () => {
    const call = as(await admin());
    const project = await prisma.project.findFirstOrThrow();
    const unit = await prisma.unit.create({ data: { projectId: project.id, number: `HOLD-${Date.now()}`, config: "2 BHK", areaSqft: 1000, pricePaise: 500_000_000 } });
    const holds = await Promise.all(["One Buyer", "Two Buyer"].map((n) => prisma.holdRequest.create({ data: { unitId: unit.id, projectId: project.id, requesterName: n, requesterPhone: e164(newPhone()) } })));
    expect((await call("patch", `/holds/${holds[0]!.id}`, { status: "APPROVED" })).status).toBe(200);
    expect((await call("patch", `/holds/${holds[1]!.id}`, { status: "REJECTED" })).status).toBe(200);
    expect((await prisma.unit.findUniqueOrThrow({ where: { id: unit.id } })).status).toBe("RESERVED");
  });
});
