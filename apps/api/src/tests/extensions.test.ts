import { describe, expect, it } from "vitest";
import request from "supertest";
import { prisma } from "@tara/db";
import { createApp } from "../app.js";

const app = createApp();

async function loginAs(email: string, password: string) {
  const res = await request(app).post("/api/auth/login").send({ email, password });
  expect(res.status).toBe(200);
  return res.body.accessToken as string;
}

describe("Phases 1–9 Extensions — Approvals, Holds, Share Links, Landing Pages & Optimistic Locking", () => {
  it("hides unverified approvals from public API and Tara AI, logs UnitHistory & enforces version lock", async () => {
    const adminToken = await loginAs("admin.tara@gmail.com", "Admin@1234");
    const slug = `test-unverified-${Date.now()}`;

    const created = await request(app)
      .post("/api/projects")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Test Unverified Residency",
        slug,
        locationName: "Narapally",
        address: "Plot 99, Test Road, Narapally",
        propertyType: "APARTMENT",
        approvals: "UNVERIFIED-RERA-999",
        approvalVerified: false,
        description: "Temporary test project to verify approval gating rules.",
        minPricePaise: 500_000_000,
        maxPricePaise: 700_000_000,
        minAreaSqft: 1200,
        maxAreaSqft: 1600,
        configurations: "2 & 3 BHK",
      });
    expect(created.status).toBe(201);
    const projectId = created.body.project.id as string;

    try {
      // Public API must hide unverified approvals
      const pub = await request(app).get(`/api/projects/${slug}`);
      expect(pub.status).toBe(200);
      expect(pub.body.project.approvals).toBe("");
      expect(pub.body.project.approvalVerified).toBe(false);

      // Tara AI must NOT quote unverified approval number
      const chatRes = await request(app).post("/api/chat/sessions/test-approval-gate/messages").send({
        projectId,
        content: "What are the RERA approvals?",
      });
      expect(chatRes.status).toBe(200);
      expect(String(chatRes.body.reply)).not.toContain("UNVERIFIED-RERA-999");

      // Create a unit, test optimistic locking & UnitHistory
      const unitRes = await request(app)
        .post("/api/units")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          projectId,
          number: "T-101",
          config: "2 BHK",
          areaSqft: 1250,
          pricePaise: 550_000_000,
        });
      expect(unitRes.status).toBe(201);
      const unitId = unitRes.body.unit.id as string;

      const conflict = await request(app)
        .patch(`/api/units/${unitId}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ status: "UNAVAILABLE", expectedVersion: 99 });
      expect(conflict.status).toBe(409);

      const okUpdate = await request(app)
        .patch(`/api/units/${unitId}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ status: "AVAILABLE", expectedVersion: 1, notes: "Verified price" });
      expect(okUpdate.status).toBe(200);
      expect(okUpdate.body.unit.version).toBe(2);

      const historyRes = await request(app)
        .get(`/api/units/${unitId}/history`)
        .set("Authorization", `Bearer ${adminToken}`);
      expect(historyRes.status).toBe(200);
      expect(historyRes.body.items.length).toBeGreaterThanOrEqual(2);

      // Hold request workflow: 1 active hold -> approve sets RESERVED -> release sets AVAILABLE
      const hold1 = await request(app).post("/api/public/holds").send({
        unitId,
        projectId,
        requesterName: "Test Buyer",
        requesterPhone: "9876500099",
      });
      expect(hold1.status).toBe(201);
      const holdId = hold1.body.hold.id as string;

      const holdDup = await request(app).post("/api/public/holds").send({
        unitId,
        projectId,
        requesterName: "Second Buyer",
        requesterPhone: "9876500088",
      });
      expect(holdDup.status).toBe(409);

      const approve = await request(app)
        .patch(`/api/holds/${holdId}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ status: "APPROVED", holdHours: 12 });
      expect(approve.status).toBe(200);

      const unitAfterApprove = await prisma.unit.findUnique({ where: { id: unitId } });
      expect(unitAfterApprove?.status).toBe("RESERVED");

      const release = await request(app)
        .patch(`/api/holds/${holdId}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ status: "RELEASED" });
      expect(release.status).toBe(200);

      const unitAfterRelease = await prisma.unit.findUnique({ where: { id: unitId } });
      expect(unitAfterRelease?.status).toBe("AVAILABLE");

      // PII-free family share link + revoke
      const share = await request(app).post("/api/share-links").send({
        projectId,
        unitIds: [unitId],
        label: "Family Shortlist Test",
      });
      expect(share.status).toBe(201);
      const token = share.body.link.token as string;

      const shareRead = await request(app).get(`/api/public/share/${token}`);
      expect(shareRead.status).toBe(200);
      expect(JSON.stringify(shareRead.body)).not.toContain("9876500099");

      await request(app).patch(`/api/share-links/${token}/revoke`);
      const shareAfterRevoke = await request(app).get(`/api/public/share/${token}`);
      expect(shareAfterRevoke.status).toBe(404);

      // Roles matrix & multilingual ad copy
      const rolesRes = await request(app)
        .get("/api/roles")
        .set("Authorization", `Bearer ${adminToken}`);
      expect(rolesRes.status).toBe(200);
      expect(rolesRes.body.items.length).toBeGreaterThanOrEqual(8);

      const adRes = await request(app)
        .post("/api/marketing/ad-copy")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ projectId, language: "te", channel: "META_ADS" });
      expect(adRes.status).toBe(200);
      expect(adRes.body.copy).toContain("Test Unverified Residency");

      // Clean up test hold requests & share links
      await prisma.holdRequest.deleteMany({ where: { projectId } });
      await prisma.shareLink.deleteMany({ where: { projectId } });
    } finally {
      await prisma.conversation.deleteMany({ where: { id: "test-approval-gate" } });
      await prisma.project.deleteMany({ where: { id: projectId } });
    }
  });

  it("handles Tenglish queries and persists AiAgentConfig prompt versions", async () => {
    const adminToken = await loginAs("admin.tara@gmail.com", "Admin@1234");
    const cfg1 = await request(app)
      .get("/api/ai-agent/config")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(cfg1.status).toBe(200);
    const v1 = cfg1.body.config.promptVersion as number;

    const cfg2 = await request(app)
      .patch("/api/ai-agent/config")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        agentName: cfg1.body.config.agentName,
        tone: cfg1.body.config.tone,
        languages: ["en", "te"],
        welcomeEn: cfg1.body.config.welcomeEn,
        welcomeTe: cfg1.body.config.welcomeTe,
        callingWindowStart: "09:30",
        callingWindowEnd: "19:30",
        hotThreshold: 70,
        warmThreshold: 40,
        autoHandoffOnHot: true,
      });
    expect(cfg2.status).toBe(200);
    expect(cfg2.body.config.promptVersion).toBe(v1 + 1);

    const tenglishRes = await request(app).post("/api/chat/sessions/test-tenglish/messages").send({
      content: "3 BHK flat price entha, site visit kavali",
    });
    expect(tenglishRes.status).toBe(200);
    expect(tenglishRes.body.language).toBe("te");
    await prisma.conversation.deleteMany({ where: { id: "test-tenglish" } });
  });
});
