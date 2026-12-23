import type { NextFunction, Request, Response } from "express";
import { prisma } from "@tara/db";
import { resolvePermissions, type Permission, type Role } from "@tara/shared";
import { AppError } from "../../middleware/error.js";

const TTL_MS = 30_000;
let cached: { at: number; rows: Array<{ role: string; permission: string; allowed: boolean }> } | null = null;

export function clearPermissionCache(): void {
  cached = null;
}

export async function getRolePermissions(role: Role): Promise<Permission[]> {
  if (!cached || Date.now() - cached.at > TTL_MS) {
    cached = { at: Date.now(), rows: await prisma.rolePermission.findMany() };
  }
  return resolvePermissions(role, cached.rows.filter((r) => r.role === role));
}

export async function hasPermission(role: Role, permission: Permission): Promise<boolean> {
  return (await getRolePermissions(role)).includes(permission);
}

/** Allows the request when the user's role has any one of the listed permissions. */
export function requirePermission(...anyOf: Permission[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) return next(new AppError(401, "UNAUTHORIZED", "Authentication required."));
    getRolePermissions(req.user.role)
      .then((granted) =>
        next(
          anyOf.some((p) => granted.includes(p))
            ? undefined
            : new AppError(403, "FORBIDDEN", "You do not have permission for this action.")
        )
      )
      .catch(next);
  };
}
