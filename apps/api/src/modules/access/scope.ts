import { prisma } from "@tara/db";
import type { AuthUser } from "../../middleware/auth.js";
import { AppError } from "../../middleware/error.js";

/**
 * Returns IDs of all active executives belonging to a manager (plus the manager's own ID).
 */
export async function getManagerTeamIds(managerId: string): Promise<string[]> {
  const members = await prisma.user.findMany({
    where: { managerId, role: "EXECUTIVE" },
    select: { id: true },
  });
  return [managerId, ...members.map((m) => m.id)];
}

/**
 * Role-scoped Prisma WHERE clause for Lead queries:
 * - ADMIN: all leads
 * - MANAGER: their team's leads + unassigned leads (ownerId: null)
 * - EXECUTIVE: only their own assigned leads
 */
export async function buildLeadAccessWhere(user: AuthUser): Promise<Record<string, unknown>> {
  if (user.role === "ADMIN") return {};
  if (user.role === "EXECUTIVE") return { ownerId: user.id };
  const teamIds = await getManagerTeamIds(user.id);
  return {
    OR: [{ ownerId: null }, { ownerId: { in: teamIds } }],
  };
}

/**
 * Enforces record-level read/write access on a single lead (detail pages, updates, calls, exports).
 */
export async function assertCanAccessLead(
  user: AuthUser,
  lead: { ownerId: string | null }
): Promise<void> {
  if (user.role === "ADMIN") return;
  if (user.role === "EXECUTIVE") {
    if (lead.ownerId !== user.id) {
      throw new AppError(403, "FORBIDDEN", "You can only access leads assigned to you.");
    }
    return;
  }
  // MANAGER: allowed if unassigned or owned by their team
  if (lead.ownerId === null) return;
  const teamIds = await getManagerTeamIds(user.id);
  if (!teamIds.includes(lead.ownerId)) {
    throw new AppError(403, "FORBIDDEN", "You can only access leads belonging to your team.");
  }
}

/**
 * Enforces that a MANAGER can only assign/reassign leads to their own team (or unassign).
 */
export async function assertCanAssignOwner(
  user: AuthUser,
  targetOwnerId: string | null
): Promise<void> {
  if (user.role === "ADMIN") return;
  if (user.role === "EXECUTIVE") {
    throw new AppError(403, "FORBIDDEN", "Only managers and admins can reassign leads.");
  }
  if (targetOwnerId === null) return;
  const teamIds = await getManagerTeamIds(user.id);
  if (!teamIds.includes(targetOwnerId)) {
    throw new AppError(403, "FORBIDDEN", "You can only assign leads to executives on your team.");
  }
}

/**
 * Role-scoped owner filter for FollowUps / SiteVisits / Calls.
 */
export async function buildOwnerAccessWhere(user: AuthUser): Promise<Record<string, unknown>> {
  if (user.role === "ADMIN") return {};
  if (user.role === "EXECUTIVE") return { ownerId: user.id };
  const teamIds = await getManagerTeamIds(user.id);
  return { ownerId: { in: teamIds } };
}
