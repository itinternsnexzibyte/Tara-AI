import request from "supertest";
import { describe, expect, it } from "vitest";
import { prisma } from "@tara/db";
import { createApp } from "../app.js";

const app = createApp();

async function loginAs(email: string, password: string): Promise<string> {
  const res = await request(app).post("/api/auth/login").send({ email, password });
  expect(res.status).toBe(200);
  return res.body.accessToken as string;
}

describe("Tara API integration tests", () => {
  it("returns ok on /api/health", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("ok");
  });

  it("proves an executive cannot read another owner's lead (RBAC)", async () => {
    const priyaToken = await loginAs("priya@tarahomes.in", "Exec@12345");
    const karthikToken = await loginAs("karthik@tarahomes.in", "Exec@12345");

    const karthikLeads = await request(app)
      .get("/api/leads")
      .set("Authorization", `Bearer ${karthikToken}`);
    expect(karthikLeads.status).toBe(200);
    expect(karthikLeads.body.items.length).toBeGreaterThan(0);

    const karthikLeadId = karthikLeads.body.items[0].id as string;
    const forbiddenRes = await request(app)
      .get(`/api/leads/${karthikLeadId}`)
      .set("Authorization", `Bearer ${priyaToken}`);
    expect(forbiddenRes.status).toBe(403);
    expect(forbiddenRes.body.code).toBe("FORBIDDEN");
  });

  it("creates public enquiry with consent and merges duplicate phone", async () => {
    const phone = `98765${Math.floor(10000 + Math.random() * 89999)}`;
    const first = await request(app).post("/api/public/enquiries").send({
      name: "Test Buyer",
      phone,
      preferredLocation: "Narapally",
      propertyType: "APARTMENT",
      configuration: "3 BHK",
      budgetText: "₹80 lakh",
      timeline: "2 months",
      consentGranted: true,
    });
    expect(first.status).toBe(201);
    expect(first.body.merged).toBe(false);

    const second = await request(app).post("/api/public/enquiries").send({
      name: "Test Buyer Updated",
      phone,
      preferredLocation: "Narapally",
      consentGranted: true,
    });
    expect(second.status).toBe(200);
    expect(second.body.merged).toBe(true);
    expect(second.body.lead.id).toBe(first.body.lead.id);

    // Cleanup test lead
    await prisma.lead.delete({ where: { id: first.body.lead.id } });
  });

  it("handles webhook idempotency without duplicating events", async () => {
    const eventId = `evt_test_${Date.now()}`;
    const r1 = await request(app)
      .post("/api/webhooks/whatsapp")
      .send({ id: eventId, type: "message.status" });
    expect(r1.status).toBe(200);
    expect(r1.body.duplicate).toBe(false);

    const r2 = await request(app)
      .post("/api/webhooks/whatsapp")
      .send({ id: eventId, type: "message.status" });
    expect(r2.status).toBe(200);
    expect(r2.body.duplicate).toBe(true);

    await prisma.webhookEvent.delete({ where: { providerEventId: eventId } });
  });

  it("discloses AI identity in Tara chat and respects opt-out", async () => {
    const sessionId = `sess_test_${Date.now()}`;
    const res1 = await request(app)
      .post(`/api/chat/sessions/${sessionId}/messages`)
      .send({ content: "Hello, I want to know prices" });
    expect(res1.status).toBe(200);
    expect(res1.body.reply.toLowerCase()).toContain("ai");

    const res2 = await request(app)
      .post(`/api/chat/sessions/${sessionId}/messages`)
      .send({ content: "Please stop contacting me" });
    expect(res2.status).toBe(200);
    expect(res2.body.optedOut).toBe(true);

    await prisma.conversation.delete({ where: { id: sessionId } });
  });

  it("advances smoothly through Saturday -> Sunday 11 AM without repeating questions", async () => {
    const sessionId = `sess_flow_${Date.now()}`;
    const r1 = await request(app)
      .post(`/api/chat/sessions/${sessionId}/messages`)
      .send({ content: "Saturday" });
    expect(r1.status).toBe(200);

    const r2 = await request(app)
      .post(`/api/chat/sessions/${sessionId}/messages`)
      .send({ content: "Sunday 11 AM" });
    expect(r2.status).toBe(200);
    expect(r2.body.reply).not.toBe(r1.body.reply);
    expect(r2.body.reply.toLowerCase()).toContain("sunday 11 am");
    expect(r2.body.reply.toLowerCase()).toContain("mobile number");

    await prisma.conversation.delete({ where: { id: sessionId } });
  });
});
