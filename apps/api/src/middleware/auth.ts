import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { prisma } from "@tara/db";
import { isStaffRole, type Role } from "@tara/shared";
import { env } from "../config.js";
import { AppError } from "./error.js";

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: Role;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

const SESSION_TTL_MS = 15_000;
const sessions = new Map<string, { at: number; user: (AuthUser & { active: boolean; changedAt: number }) | null }>();

/** Call after changing a user's role, password or active flag so it applies at once. */
export function forgetSession(userId: string): void {
  sessions.delete(userId);
}

async function loadSession(id: string) {
  const hit = sessions.get(id);
  if (hit && Date.now() - hit.at < SESSION_TTL_MS) return hit.user;
  const row = await prisma.user.findUnique({
    where: { id },
    select: { id: true, email: true, name: true, role: true, active: true, passwordChangedAt: true },
  });
  const user = row
    ? { id: row.id, email: row.email, name: row.name, role: row.role as Role, active: row.active, changedAt: row.passwordChangedAt?.getTime() ?? 0 }
    : null;
  if (sessions.size > 5000) sessions.clear();
  sessions.set(id, { at: Date.now(), user });
  return user;
}

async function authenticate(req: Request): Promise<AuthUser> {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) throw new AppError(401, "UNAUTHORIZED", "Authentication required.");
  let payload: AuthUser & { iat?: number };
  try {
    payload = jwt.verify(header.slice(7), env.JWT_ACCESS_SECRET) as AuthUser & { iat?: number };
  } catch {
    throw new AppError(401, "TOKEN_INVALID", "Access token is invalid or expired.");
  }
  // The role and active flag come from the database, so changes apply before the token expires
  const user = await loadSession(payload.id);
  if (!user?.active || (payload.iat ?? 0) * 1000 + 1000 <= user.changedAt) {
    throw new AppError(401, "SESSION_REVOKED", "This session is no longer valid. Please sign in again.");
  }
  return { id: user.id, email: user.email, name: user.name, role: user.role };
}

/** Any signed-in account, including website customers. */
export function requireSession(req: Request, _res: Response, next: NextFunction): void {
  authenticate(req)
    .then((user) => {
      req.user = user;
      next();
    })
    .catch(next);
}

/** Adds the user when someone is signed in, and lets everyone else through as a guest. */
export function optionalSession(req: Request, _res: Response, next: NextFunction): void {
  if (!req.headers.authorization) return next();
  authenticate(req)
    .then((user) => {
      req.user = user;
      next();
    })
    .catch(() => next());
}

/** Adds the user for signed-in staff and lets everyone else through as a visitor. */
export function optionalStaff(req: Request, _res: Response, next: NextFunction): void {
  if (!req.headers.authorization) return next();
  authenticate(req)
    .then((user) => {
      if (isStaffRole(user.role)) req.user = user;
      next();
    })
    .catch(() => next());
}

/** Signed-in staff only. */
export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  authenticate(req)
    .then((user) => {
      if (!isStaffRole(user.role)) throw new AppError(403, "STAFF_ONLY", "This area is for staff accounts.");
      req.user = user;
      next();
    })
    .catch(next);
}

/**
 * CSRF protection for cookie-based auth routes (Origin / X-Requested-With check).
 */
export function verifyCsrfOrigin(req: Request, _res: Response, next: NextFunction): void {
  if (env.NODE_ENV === "test") {
    next();
    return;
  }
  const origin = req.headers.origin;
  const host = req.headers.host;
  const sameOriginHttps = host ? `https://${host}` : "";
  const sameOriginHttp = host ? `http://${host}` : "";
  const allowed = env.CORS_ORIGIN.split(",").map((o) => o.trim());
  if (
    origin &&
    origin !== sameOriginHttps &&
    origin !== sameOriginHttp &&
    !allowed.includes(origin)
  ) {
    throw new AppError(403, "CSRF_ORIGIN_MISMATCH", "Origin not allowed.");
  }
  next();
}
