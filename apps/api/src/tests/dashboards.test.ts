import request from "supertest";
import { describe, expect, it } from "vitest";
import { prisma } from "@tara/db";
import { createApp } from "../app.js";
import { computeConversionRate } from "../modules/dashboard/service.js";

const app = createApp();

async function loginAs(email: string, password: string): Promise<string> {
  const res = await request(app).post("/api/auth/login").send({ email, password });
  expect(res.status).toBe(200);
  return res.body.accessToken as string;
}

describe("Role-based dashboards, RBAC isolation, metrics accuracy & reassignment", () => {
  it("blocks each role from restricted dashboards and other teams' data", async () => {
    const managerToken = await loginAs("manager.tara@gmail.com", "Manager@1234");
    const execToken = await loginAs("executive.tara@gmail.com", "Executive@1234");
    const otherExecToken = await loginAs("karthik@tarahomes.in", "Exec@12345");

    // Executive blocked from Admin & Manager dashboards
    expect((await request(app).get("/api/dashboard/admin").set("Authorization", `Bearer ${execToken}`)).status).toBe(403);
    expect((await request(app).get("/api/dashboard/manager").set("Authorization", `Bearer ${execToken}`)).status).toBe(403);

    // Manager blocked from Admin dashboard
    expect((await request(app).get("/api/dashboard/admin").set("Authorization", `Bearer ${managerToken}`)).status).toBe(403);

    // Manager blocked from reading a lead owned by an executive on ANOTHER manager's team (karthik)
    const karthikLeads = await request(app)
      .get("/api/leads")
      .set("Authorization", `Bearer ${otherExecToken}`);
    expect(karthikLeads.status).toBe(200);
    expect(karthikLeads.body.items.length).toBeGreaterThan(0);
    const karthikLeadId = karthikLeads.body.items[0].id as string;

    const mgrForbidden = await request(app)
      .get(`/api/leads/${karthikLeadId}`)
      .set("Authorization", `Bearer ${managerToken}`);
    expect(mgrForbidden.status).toBe(403);

    // Executive blocked from reading unassigned lead, while Manager CAN read it
    const unassigned = await prisma.lead.findFirst({ where: { ownerId: null } });
    expect(unassigned).not.toBeNull();

    const execUnassigned = await request(app)
      .get(`/api/leads/${unassigned!.id}`)
      .set("Authorization", `Bearer ${execToken}`);
    expect(execUnassigned.status).toBe(403);

    const mgrUnassigned = await request(app)
      .get(`/api/leads/${unassigned!.id}`)
      .set("Authorization", `Bearer ${managerToken}`);
    expect(mgrUnassigned.status).toBe(200);
  });

  it("matches Admin dashboard metric totals exactly against database counts", async () => {
    const adminToken = await loginAs("admin.tara@gmail.com", "Admin@1234");
    const res = await request(app)
      .get("/api/dashboard/admin")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);

    const [dbTotal, dbNew, dbConverted, dbLost, dbAvailUnits] = await Promise.all([
      prisma.lead.count(),
      prisma.lead.count({ where: { stage: "NEW" } }),
      prisma.lead.count({ where: { stage: "CONVERTED" } }),
      prisma.lead.count({ where: { stage: "LOST" } }),
      prisma.unit.count({ where: { status: "AVAILABLE" } }),
    ]);

    expect(res.body.kpis.totalLeads).toBe(dbTotal);
    expect(res.body.kpis.newLeads).toBe(dbNew);
    expect(res.body.kpis.convertedLeads).toBe(dbConverted);
    expect(res.body.kpis.lostLeads).toBe(dbLost);
    expect(res.body.kpis.availableUnits).toBe(dbAvailUnits);
    expect(res.body.tara.aiCost).toBeNull();
    expect(computeConversionRate(0, 0)).toBeNull();
    expect(computeConversionRate(2, 8)).toBe(25);
  });

  it("moves a lead between executives' /api/dashboard/executive when reassigned by their manager", async () => {
    const managerToken = await loginAs("manager.tara@gmail.com", "Manager@1234");
    const execAToken = await loginAs("executive.tara@gmail.com", "Executive@1234");
    const execBToken = await loginAs("priya@tarahomes.in", "Exec@12345");

    const execA = await prisma.user.findUniqueOrThrow({ where: { email: "executive.tara@gmail.com" } });
    const execB = await prisma.user.findUniqueOrThrow({ where: { email: "priya@tarahomes.in" } });

    const beforeA = await request(app)
      .get("/api/dashboard/executive")
      .set("Authorization", `Bearer ${execAToken}`);
    const beforeB = await request(app)
      .get("/api/dashboard/executive")
      .set("Authorization", `Bearer ${execBToken}`);

    const allLeadsA = [
      ...beforeA.body.leads.hot,
      ...beforeA.body.leads.warm,
      ...beforeA.body.leads.cold,
    ] as Array<{ id: string }>;
    expect(allLeadsA.length).toBeGreaterThan(0);
    const leadId = allLeadsA[0]!.id;

    // Manager reassigns lead from execA -> execB
    const patchRes = await request(app)
      .patch(`/api/leads/${leadId}`)
      .set("Authorization", `Bearer ${managerToken}`)
      .send({ ownerId: execB.id });
    expect(patchRes.status).toBe(200);

    const afterA = await request(app)
      .get("/api/dashboard/executive")
      .set("Authorization", `Bearer ${execAToken}`);
    const afterB = await request(app)
      .get("/api/dashboard/executive")
      .set("Authorization", `Bearer ${execBToken}`);

    expect(afterA.body.summary.assigned).toBe(beforeA.body.summary.assigned - 1);
    expect(afterB.body.summary.assigned).toBe(beforeB.body.summary.assigned + 1);

    // Restore original owner
    await request(app)
      .patch(`/api/leads/${leadId}`)
      .set("Authorization", `Bearer ${managerToken}`)
      .send({ ownerId: execA.id });
  });
});
