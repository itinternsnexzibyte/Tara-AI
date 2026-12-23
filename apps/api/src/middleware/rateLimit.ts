import type { Request } from "express";
import rateLimit from "express-rate-limit";
import jwt from "jsonwebtoken";
import { env } from "../config.js";

export interface ApiLimits {
  visitor: number;
  signedIn: number;
  webhook: number;
}
const LIMITS: ApiLimits =
  env.NODE_ENV === "test"
    ? { visitor: 5000, signedIn: 5000, webhook: 5000 }
    : { visitor: 600, signedIn: 3000, webhook: 6000 };

/** The user in a genuinely signed token. Only used for counting; routes still check the session. */
function tokenUser(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) return null;
  try {
    return (jwt.verify(header.slice(7), env.JWT_ACCESS_SECRET) as { id?: string }).id ?? null;
  } catch {
    return null;
  }
}

function keyOf(req: Request): { kind: keyof ApiLimits; key: string } {
  const user = tokenUser(req);
  if (user) return { kind: "signedIn", key: `user:${user}` };
  if (req.path.startsWith("/webhooks/")) return { kind: "webhook", key: `webhook:${req.ip}` };
  return { kind: "visitor", key: `ip:${req.ip}` };
}

/** Counts signed-in people one by one, so an office sharing one internet address is not locked out together. */
export function apiRateLimit(limits: ApiLimits = LIMITS) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: (req) => limits[keyOf(req).kind],
    keyGenerator: (req) => keyOf(req).key,
    standardHeaders: true,
    legacyHeaders: false,
    message: { code: "RATE_LIMITED", message: "Too many requests. Please wait a few minutes and try again." },
  });
}

/** Sending in a property carries photos, so one address may do it only a few times an hour. */
export const submissionLimit = (limit = env.NODE_ENV === "test" ? 5000 : 10) =>
  rateLimit({
    windowMs: 60 * 60 * 1000,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    message: { code: "RATE_LIMITED", message: "You have sent several properties already. Please call us, or try again in an hour." },
  });
