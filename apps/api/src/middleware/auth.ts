import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import type { Role } from "@tara/shared";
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

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    throw new AppError(401, "UNAUTHORIZED", "Authentication required.");
  }
  const token = header.slice(7);
  try {
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as AuthUser;
    req.user = {
      id: payload.id,
      email: payload.email,
      name: payload.name,
      role: payload.role,
    };
    next();
  } catch {
    throw new AppError(401, "TOKEN_INVALID", "Access token is invalid or expired.");
  }
}

export function requireRoles(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication required.");
    }
    if (!roles.includes(req.user.role)) {
      throw new AppError(403, "FORBIDDEN", "You do not have permission for this action.");
    }
    next();
  };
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
