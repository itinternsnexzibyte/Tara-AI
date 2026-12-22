import crypto from "node:crypto";
import request from "supertest";
import { expect } from "vitest";
import { createApp } from "../app.js";

export const app = createApp();
export const newPhone = () => `9${crypto.randomInt(100_000_000, 999_999_999)}`;
export const e164 = (phone: string) => `+91${phone}`;

export async function login(email: string, password: string): Promise<string> {
  const res = await request(app).post("/api/auth/login").send({ email, password });
  expect(res.status).toBe(200);
  return res.body.accessToken as string;
}
export const admin = () => login("admin@tarahomes.in", "Admin@12345");
export const executive = () => login("priya@tarahomes.in", "Exec@12345");

type Method = "get" | "post" | "patch" | "put" | "delete";
export const as = (token: string) => (method: Method, path: string, body?: object) => {
  const req = request(app)[method](`/api${path}`).set("Authorization", `Bearer ${token}`);
  return body ? req.send(body) : req;
};
export async function newLead(call: ReturnType<typeof as>, extra: object = {}) {
  const phone = newPhone();
  const res = await call("post", "/leads", { name: "Spec Buyer", phone, consentGranted: true, ...extra });
  expect(res.status).toBe(201);
  return { ...(res.body.lead as { id: string; name: string }), phone };
}
