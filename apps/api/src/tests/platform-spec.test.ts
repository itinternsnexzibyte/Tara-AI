import crypto from "node:crypto";
import request from "supertest";
import { afterEach, describe, expect, it } from "vitest";
import { prisma } from "@tara/db";
import { env } from "../config.js";
import { admin, app, as, e164, executive, login, newLead, newPhone } from "./helpers.js";

const mutable = env as unknown as Record<string, string>;
const original = { ...mutable };
afterEach(() => Object.assign(mutable, original));

describe("Accounts and permissions", () => {
  it("never gives staff access through public sign-up", async () => {
    const email = `signup-${Date.now()}@example.com`;
    const res = await request(app).post("/api/auth/register").send({ name: "Sneaky User", email, password: "Passw0rd!x", role: "ADMIN" });
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe("CUSTOMER");
    expect((await as(res.body.accessToken)("get", "/leads")).status).toBe(403);
    expect((await as(res.body.accessToken)("get", "/roles")).status).toBe(403);
  });

  it("lets staff in only at the login of their own role, without telling strangers which one that is", async () => {
    const signIn = (email: string, password: string, portal?: string) => request(app).post("/api/auth/login").send({ email, password, portal });
    const people = { admin: ["admin.tara@gmail.com", "Admin@1234"], manager: ["manager.tara@gmail.com", "Manager@1234"], executive: ["executive.tara@gmail.com", "Executive@1234"] } as const;
    for (const [own, [email, password]] of Object.entries(people)) {
      for (const portal of Object.keys(people)) {
        const res = await signIn(email, password, portal);
        expect(res.status, `${own} at ${portal}`).toBe(own === portal ? 200 : 403);
        if (own === portal) continue;
        expect(res.body).toMatchObject({ code: "WRONG_PORTAL", fields: { portal: own } });
        expect(res.headers["set-cookie"]).toBeUndefined();
        expect(res.body.accessToken).toBeUndefined();
      }
    }
    expect((await signIn(people.admin[0], "Wrong-password-1", "manager")).body.code).toBe("INVALID_CREDENTIALS");
    expect((await signIn(people.admin[0], people.admin[1])).status).toBe(200);
    expect((await signIn(people.admin[0], people.admin[1], "boss")).status).toBe(400);
    const email = `portal-${Date.now()}@example.com`;
    await request(app).post("/api/auth/register").send({ name: "Website Visitor", email, password: "Visitor@1234" });
    expect((await signIn(email, "Visitor@1234", "admin")).body.code).toBe("NOT_STAFF");
    await prisma.user.deleteMany({ where: { email } });
  });

  it("changes a password, ends other sessions and accepts a reset token only once", async () => {
    const call = as(await admin());
    const email = `staff-${Date.now()}@example.com`;
    const made = await call("post", "/users", { name: "New Exec", email, role: "EXECUTIVE", password: "First@12345", serviceAreas: ["Kompally"] });
    expect(made.status).toBe(201);
    const token = await login(email, "First@12345");
    const changed = await as(token)("post", "/auth/change-password", { currentPassword: "First@12345", newPassword: "Second@12345" });
    expect(changed.status).toBe(200);
    expect((await request(app).post("/api/auth/login").send({ email, password: "First@12345" })).status).toBe(401);

    const raw = crypto.randomBytes(32).toString("hex");
    await prisma.passwordResetToken.create({
      data: { userId: made.body.user.id, tokenHash: crypto.createHash("sha256").update(raw).digest("hex"), expiresAt: new Date(Date.now() + 60_000) },
    });
    expect((await request(app).post("/api/auth/reset-password").send({ token: raw, password: "Third@12345" })).status).toBe(200);
    expect((await request(app).post("/api/auth/reset-password").send({ token: raw, password: "Fourth@12345" })).status).toBe(400);
    await login(email, "Third@12345");

    await call("patch", `/users/${made.body.user.id}`, { active: false });
    expect((await request(app).post("/api/auth/login").send({ email, password: "Third@12345" })).status).toBeGreaterThanOrEqual(401);
  });

  it("answers the same for known and unknown reset emails", async () => {
    const a = await request(app).post("/api/auth/forgot-password").send({ email: "priya@tarahomes.in" });
    const b = await request(app).post("/api/auth/forgot-password").send({ email: "nobody@example.com" });
    expect([a.status, a.body]).toEqual([b.status, b.body]);
  });

  it("applies an edited role permission at once and keeps locked roles locked", async () => {
    const call = as(await admin());
    const exec = as(await executive());
    const before = (await call("get", "/roles")).body.items.find((r: { code: string }) => r.code === "EXECUTIVE").permissions as string[];
    try {
      await call("put", "/roles/EXECUTIVE/permissions", { permissions: before.filter((p) => p !== "calls.view") });
      expect((await exec("get", "/calls")).status).toBe(403);
    } finally {
      expect((await call("put", "/roles/EXECUTIVE/permissions", { permissions: before })).status).toBe(200);
    }
    expect((await exec("get", "/calls")).status).toBe(200);
    expect((await call("put", "/roles/SUPER_ADMIN/permissions", { permissions: [] })).body.code).toBe("ROLE_LOCKED");
    expect((await exec("put", "/roles/EXECUTIVE/permissions", { permissions: before })).status).toBe(403);
  });
});

describe("Webhooks", () => {
  it("rejects bad signatures and accepts good ones when a secret is set", async () => {
    mutable.PORTAL_WEBHOOK_SECRET = "portal-test-secret";
    const body = JSON.stringify({ id: `portal-${Date.now()}`, name: "Portal Buyer", phone: newPhone(), portal: "TestPortal", consent: true });
    const post = (sig: string) => request(app).post("/api/webhooks/portal").set("Content-Type", "application/json").set("X-Tara-Signature", sig).send(body);
    expect((await post("sha256=bad")).status).toBe(401);
    const good = await post(`sha256=${crypto.createHmac("sha256", "portal-test-secret").update(body).digest("hex")}`);
    expect(good.body).toMatchObject({ duplicate: false, status: "PROCESSED" });
  });

  it("turns a Google lead form into a lead and ignores the repeat", async () => {
    mutable.GOOGLE_LEAD_WEBHOOK_KEY = "g-key";
    const phone = newPhone();
    const payload = {
      lead_id: `g-${Date.now()}`, google_key: "g-key", campaign_id: 42,
      user_column_data: [{ column_id: "FULL_NAME", string_value: "Google Buyer" }, { column_id: "PHONE_NUMBER", string_value: e164(phone) }],
    };
    expect((await request(app).post("/api/webhooks/google").send({ ...payload, google_key: "wrong" })).status).toBe(401);
    expect((await request(app).post("/api/webhooks/google").send(payload)).body.status).toBe("PROCESSED");
    expect((await request(app).post("/api/webhooks/google").send(payload)).body.duplicate).toBe(true);
    const leads = await prisma.lead.findMany({ where: { phone: e164(phone) } });
    expect(leads).toHaveLength(1);
    expect(leads[0]).toMatchObject({ source: "GOOGLE_ADS", name: "Google Buyer" });
    const stored = await prisma.webhookEvent.findFirstOrThrow({ where: { providerEventId: `google:${payload.lead_id}` } });
    expect(stored.payloadJson).not.toContain("g-key");
  });

  it("keeps a failed event with its reason so it can be replayed", async () => {
    const call = as(await admin());
    const id = `leadgen-${Date.now()}`;
    const res = await request(app).post("/api/webhooks/meta").send({ id, entry: [{ changes: [{ field: "leadgen", value: { leadgen_id: id } }] }] });
    expect(res.body.status).toBe("FAILED");
    const event = (await call("get", "/webhook-events?status=FAILED")).body.items.find((e: { providerEventId: string }) => e.providerEventId === id);
    expect(event.error).toContain("META_PAGE_ACCESS_TOKEN");
    expect((await call("post", `/webhook-events/${event.id}/replay`)).body.status).toBe("FAILED");
  });

  it("stores a finished call with transcript, duration and qualification", async () => {
    const lead = await newLead(as(await admin()));
    const call = await prisma.call.create({ data: { leadId: lead.id, providerCallId: `vapi-${Date.now()}`, status: "QUEUED" } });
    const res = await request(app).post("/api/webhooks/voice").send({
      message: {
        type: "end-of-call-report", endedReason: "customer-ended-call", startedAt: "2026-01-01T10:00:00Z", endedAt: "2026-01-01T10:01:30Z",
        call: { id: call.providerCallId },
        artifact: { transcript: "AI: Hello\nUser: I want a 3 BHK in Narapally, budget 80 lakhs", messages: [{ role: "bot", message: "Hello" }, { role: "user", message: "I want a 3 BHK in Narapally, budget 80 lakhs" }] },
      },
    });
    expect(res.body.status).toBe("PROCESSED");
    const saved = await prisma.call.findUniqueOrThrow({ where: { id: call.id } });
    expect(saved).toMatchObject({ status: "COMPLETED", durationSec: 90 });
    expect(saved.qualificationJson).toContain("3 BHK");
  });
});

describe("Conversations", () => {
  it("lets staff take over a web chat, silences Tara and shows the reply to the visitor", async () => {
    const call = as(await admin());
    const id = crypto.randomUUID();
    const first = await request(app).post(`/api/chat/sessions/${id}/messages`).send({ content: "I want to talk to a human executive" });
    expect(first.status).toBe(200);
    expect((await prisma.conversation.findUniqueOrThrow({ where: { id } })).status).toBe("HANDED_OFF");
    expect((await call("post", `/conversations/${id}/reply`, { message: "Hi" })).body.code).toBe("NOT_ASSIGNED");
    expect((await call("post", `/conversations/${id}/take-over`)).status).toBe(200);
    expect((await call("post", `/conversations/${id}/reply`, { message: "Hello, this is the sales team." })).status).toBe(201);
    const next = await request(app).post(`/api/chat/sessions/${id}/messages`).send({ content: "What is the price?" });
    expect(next.body).toMatchObject({ staffHandling: true, reply: "" });
    const seen = await request(app).get(`/api/chat/sessions/${id}/messages`);
    expect(JSON.stringify(seen.body)).toContain("this is the sales team");
    expect((await call("post", `/conversations/${id}/release`, { close: true })).body.conversation.status).toBe("CLOSED");
  });
});

describe("Knowledge and Tara's configuration", () => {
  it("unapproves edited knowledge, keeps history and restores it", async () => {
    const call = as(await admin());
    const made = await call("post", "/knowledge", { title: "Spec parking rule", category: "FAQ", text: "Each flat has one covered parking space." });
    const id = made.body.chunk.id as string;
    expect(made.body.chunk).toMatchObject({ approved: false, projectId: null });
    await call("patch", `/knowledge/${id}/approve`, { approved: true });
    const edited = await call("patch", `/knowledge/${id}`, { text: "Each flat has two covered parking spaces." });
    expect(edited.body.chunk).toMatchObject({ approved: false, version: 2 });
    const versions = (await call("get", `/knowledge/${id}/versions`)).body.items as Array<{ id: string; action: string }>;
    expect(versions.map((v) => v.action).sort()).toEqual(["APPROVED", "CREATED", "EDITED"]);
    const restored = await call("post", `/knowledge/${id}/restore`, { versionId: versions.find((v) => v.action === "CREATED")!.id });
    expect(restored.body.chunk).toMatchObject({ version: 3, approved: false, text: "Each flat has one covered parking space." });
    expect((await call("delete", `/knowledge/${id}`)).status).toBe(200);
  });

  it("turns an uploaded text file into draft entries and refuses a disguised file", async () => {
    const call = as(await admin());
    const file = (name: string, content: string) => ({ title: "Spec document", filename: name, mimeType: "", base64Data: Buffer.from(content).toString("base64") });
    const ok = await call("post", "/knowledge-documents", file("faq.txt", "The clubhouse opens at 6 am.\n\nThe pool closes at 9 pm."));
    expect(ok.status).toBe(201);
    expect(ok.body.document.entriesCount).toBe(1);
    const chunks = await prisma.knowledgeChunk.findMany({ where: { documentId: ok.body.document.id } });
    expect(chunks.every((c) => !c.approved)).toBe(true);
    await prisma.knowledgeChunk.deleteMany({ where: { documentId: ok.body.document.id } });
    expect((await call("post", "/knowledge-documents", file("fake.pdf", "this is not a pdf at all"))).status).toBe(400);
  });

  it("versions the AI configuration and restores an earlier version", async () => {
    const call = as(await admin());
    const before = (await call("get", "/ai-agent/config")).body.config;
    const saved = await call("patch", "/ai-agent/config", { tone: "Spec test tone", escalationKeywords: ["lawyer"] });
    expect(saved.body.config).toMatchObject({ tone: "Spec test tone", promptVersion: before.promptVersion + 1, agentName: before.agentName });
    const old = (await call("get", "/ai-agent/versions")).body.items.find((v: { version: number }) => v.version === before.promptVersion);
    const restored = await call("post", `/ai-agent/versions/${old.id}/restore`);
    expect(restored.body.config).toMatchObject({ tone: before.tone, promptVersion: before.promptVersion + 2 });
    expect((await call("patch", "/ai-agent/config", { hotThreshold: 50, warmThreshold: 60 })).status).toBe(400);
  });

  it("runs and stores a safety evaluation", async () => {
    const call = as(await admin());
    const run = await call("post", "/ai-agent/evaluations");
    expect(run.status).toBe(201);
    const failed = run.body.run.results.filter((r: { passed: boolean }) => !r.passed);
    expect(failed).toEqual([]);
    expect((await call("get", "/ai-agent/evaluations")).body.items[0].id).toBe(run.body.run.id);
  }, 60_000);
});

describe("Marketing", () => {
  it("counts only tagged leads and shows no cost per lead without real spend", async () => {
    const call = as(await admin());
    const tag = `spec-${Date.now()}`;
    const made = await call("post", "/campaigns", { name: "Spec campaign", channel: "META_ADS", budgetPaise: 5_000_000, utmCampaign: tag });
    expect(made.status).toBe(201);
    await request(app).post("/api/public/enquiries").send({ name: "Tagged Buyer", phone: newPhone(), consentGranted: true, utmCampaign: tag });
    const find = async () => (await call("get", "/campaigns")).body.items.find((c: { id: string }) => c.id === made.body.campaign.id);
    expect(await find()).toMatchObject({ leadsCount: 1, costPerLeadPaise: null });
    await call("patch", `/campaigns/${made.body.campaign.id}`, { spendPaise: 200_000 });
    expect(await find()).toMatchObject({ costPerLeadPaise: 200_000, name: "Spec campaign", budgetPaise: 5_000_000 });
    expect((await call("post", "/campaigns/sync-spend")).body.code).toBe("NOT_CONFIGURED");
  });

  it("sends an edited template back to draft and refuses unknown placeholders", async () => {
    const call = as(await admin());
    const body = { name: `spec ${Date.now()}`, channel: "WHATSAPP", body: "Hi {{name}}, about {{project}}" };
    const t = (await call("post", "/message-templates", body)).body.template;
    expect(t.status).toBe("DRAFT");
    expect((await call("patch", `/message-templates/${t.id}`, { status: "APPROVED" })).body.template.status).toBe("APPROVED");
    expect((await call("patch", `/message-templates/${t.id}`, { body: "Hello {{name}}!" })).body.template.status).toBe("DRAFT");
    expect((await call("post", "/message-templates", { ...body, name: "bad", body: "Hi {{salary}}" })).body.code).toBe("UNKNOWN_VARIABLE");
    await call("patch", `/message-templates/${t.id}`, { status: "ARCHIVED" });
  });
});

describe("Privacy, audit and reports", () => {
  it("exports and then erases a customer, keeping an anonymous sale", async () => {
    const call = as(await admin());
    const project = await prisma.project.findFirstOrThrow();
    const plain = await newLead(call);
    const sold = await newLead(call);
    await call("post", "/sales", { leadId: sold.id, projectId: project.id, amountPaise: 1_000_000 });
    expect((await call("get", `/privacy/leads/${plain.id}/export`)).body.lead.phone).toBe(e164(plain.phone));
    expect((await call("post", `/privacy/leads/${plain.id}/erase`, {})).status).toBe(400);
    expect((await call("post", `/privacy/leads/${plain.id}/erase`, { confirm: "ERASE" })).body.keptForSale).toBe(false);
    expect((await call("post", `/privacy/leads/${sold.id}/erase`, { confirm: "ERASE" })).body.keptForSale).toBe(true);
    expect(await prisma.lead.findUnique({ where: { id: plain.id } })).toBeNull();
    const kept = await prisma.lead.findUniqueOrThrow({ where: { id: sold.id } });
    expect(kept.name).toBe("Erased customer");
    expect(JSON.stringify(kept)).not.toContain(sold.phone);
    const log = await call("get", "/audit-logs?action=CUSTOMER_DATA_ERASED");
    expect(log.body.items.length).toBeGreaterThanOrEqual(2);
  });

  it("validates settings, and limits admin screens to people with permission", async () => {
    const call = as(await admin());
    const { scoring } = (await call("get", "/settings")).body.settings;
    expect((await call("put", "/settings/scoring", { ...scoring, budget: 99 })).status).toBe(400);
    expect((await call("put", "/settings/scoring", scoring)).status).toBe(200);
    const exec = as(await executive());
    for (const path of ["/settings", "/audit-logs", "/reports/performance", "/webhook-events", "/privacy/retention"]) {
      expect([path, (await exec("get", path)).status]).toEqual([path, 403]);
    }
  });

  it("reports performance with a CSV download", async () => {
    const call = as(await admin());
    const res = await call("get", "/reports/performance");
    expect(res.status).toBe(200);
    expect(res.body.totals.leads).toBe(await prisma.lead.count({ where: { archivedAt: null } }));
    expect((await call("get", "/reports/performance?format=csv")).text).toContain("Executive");
  });

  it("hides internal project details from the public", async () => {
    const list = await request(app).get("/api/projects");
    expect(JSON.stringify(list.body)).not.toContain("rawApprovals");
    expect(list.body.items[0].counts.leads).toBeUndefined();
  });
});

describe("Approval claims inside knowledge", () => {
  it("are left out for an unverified project and return once it is verified", async () => {
    const { prisma } = await import("@tara/db");
    const { searchApprovedKnowledge, withoutApprovalClaims } = await import("../modules/chat/service.js");
    expect(withoutApprovalClaims("The layout is HMDA approved. Uppal metro is 6 minutes away.")).toBe("Uppal metro is 6 minutes away.");

    const project = await prisma.project.findFirstOrThrow({ where: { slug: "lakeview-residency" } });
    const texts = async () => (await searchApprovedKnowledge(project.id, "HMDA RERA approval Lakeview")).map((k) => k.text).join(" ");
    try {
      await prisma.project.update({ where: { id: project.id }, data: { approvalVerified: false } });
      expect(await texts()).not.toMatch(/HMDA|RERA/);
      await prisma.project.update({ where: { id: project.id }, data: { approvalVerified: true } });
      expect(await texts()).toMatch(/HMDA|RERA/);
    } finally {
      await prisma.project.update({ where: { id: project.id }, data: { approvalVerified: project.approvalVerified } });
    }
  });
});

describe("Request limits", () => {
  it("count signed-in people separately from others at the same address", async () => {
    const [{ default: express }, { default: jwt }, { env }, { apiRateLimit }] = await Promise.all([
      import("express"), import("jsonwebtoken"), import("../config.js"), import("../middleware/rateLimit.js"),
    ]);
    const app = express();
    app.use("/api", apiRateLimit({ visitor: 1, signedIn: 2, webhook: 1 }), (_req, res) => void res.json({}));
    const get = (token?: string) => {
      const r = request(app).get("/api/leads");
      return token ? r.set("Authorization", `Bearer ${token}`) : r;
    };
    const a = jwt.sign({ id: "a" }, env.JWT_ACCESS_SECRET);
    const b = jwt.sign({ id: "b" }, env.JWT_ACCESS_SECRET);
    expect((await get()).status).toBe(200);
    const blocked = await get();
    expect(blocked.status).toBe(429);
    expect(blocked.body.code).toBe("RATE_LIMITED");
    expect((await get("forged.token.value")).status).toBe(429);
    expect([(await get(a)).status, (await get(a)).status, (await get(a)).status]).toEqual([200, 200, 429]);
    expect((await get(b)).status).toBe(200);
  });
});
