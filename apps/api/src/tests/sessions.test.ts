import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@tara/db";
import { app } from "./helpers.js";

const email = `session-${Date.now()}@example.com`;
const password = "Session@12345";
const cookieOf = (res: request.Response) => String(res.headers["set-cookie"]).split(";")[0]!;
const refresh = (cookie: string) => request(app).post("/api/auth/refresh").set("Cookie", cookie);

let cookie: string;
let accessToken: string;

beforeEach(async () => {
  await prisma.user.deleteMany({ where: { email } });
  const res = await request(app).post("/api/auth/register").send({ name: "Session Tester", email, password });
  expect(res.status).toBe(201);
  cookie = cookieOf(res);
  accessToken = res.body.accessToken;
});
afterAll(() => prisma.user.deleteMany({ where: { email } }));

describe("staying signed in", () => {
  it("accepts the same cookie from two tabs and from a page left too early", async () => {
    expect((await Promise.all([refresh(cookie), refresh(cookie)])).map((r) => r.status)).toEqual([200, 200]);
    expect((await refresh(cookie)).status).toBe(200);
  });

  it("tells the website quietly that a guest has no session, and other callers as before", async () => {
    const guest = await request(app).post("/api/auth/refresh?optional=1");
    expect(guest.status).toBe(204);
    expect(guest.headers["set-cookie"]).toBeUndefined();
    expect((await request(app).post("/api/auth/refresh")).status).toBe(401);
    expect((await request(app).post("/api/auth/refresh?optional=1").set("Cookie", "tara_refresh=wrong")).status).toBe(401);
  });

  it("refuses a swapped cookie once the few seconds are over", async () => {
    await refresh(cookie);
    const past = new Date(Date.now() - 25_000);
    await prisma.refreshToken.updateMany({ where: { user: { email }, rotatedAt: { not: null } }, data: { rotatedAt: past } });
    expect((await refresh(cookie)).status).toBe(401);
  });

  it("refuses every earlier cookie straight after signing out", async () => {
    const next = cookieOf(await refresh(cookie));
    await request(app).post("/api/auth/logout").set("Cookie", next);
    expect((await refresh(next)).status).toBe(401);
    expect((await refresh(cookie)).status).toBe(401);
  });

  it("refuses every earlier cookie straight after a password change", async () => {
    const next = cookieOf(await refresh(cookie));
    const changed = await request(app)
      .post("/api/auth/change-password")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({ currentPassword: password, newPassword: "Another@12345" });
    expect(changed.status).toBe(200);
    expect((await refresh(next)).status).toBe(401);
    expect((await refresh(cookie)).status).toBe(401);
    expect((await refresh(cookieOf(changed))).status).toBe(200);
  });

  it("refuses a recently swapped cookie when the account is switched off", async () => {
    await refresh(cookie);
    await prisma.user.update({ where: { email }, data: { active: false } });
    expect((await refresh(cookie)).status).toBe(401);
  });
});
