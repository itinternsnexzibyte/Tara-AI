import { prisma } from "@tara/db";
import { ADMIN_ROLES, EXECUTIVE_ROLES } from "@tara/shared";
import type { AuthUser } from "../../middleware/auth.js";
import { AppError } from "../../middleware/error.js";

export function isAdminRole(role: string): boolean {
  return (ADMIN_ROLES as readonly string[]).includes(role);
}

export function isExecutiveRole(role: string): boolean {
  return (EXECUTIVE_ROLES as readonly string[]).includes(role);
}

/**
 * Returns IDs of all active executives belonging to a manager (plus the manager's own ID).
 */
export async function getManagerTeamIds(managerId: string): Promise<string[]> {
  const members = await prisma.user.findMany({
    where: { managerId, role: { in: [...EXECUTIVE_ROLES] } },
    select: { id: true },
  });
  return [managerId, ...members.map((m) => m.id)];
}

/**
 * Role-scoped Prisma WHERE clause for Lead queries:
 * - ADMIN / SUPER_ADMIN / BUSINESS_OWNER / SUPPORT_ADMIN: all non-archived leads
 * - MANAGER / MARKETING_MANAGER: their team's leads + unassigned leads (ownerId: null)
 * - EXECUTIVE / INSIDE_SALES_EXECUTIVE / FIELD_SALES_EXECUTIVE: only their own assigned leads
 */
export async function buildLeadAccessWhere(user: AuthUser): Promise<Record<string, unknown>> {
  if (isAdminRole(user.role)) return { archivedAt: null };
  if (isExecutiveRole(user.role)) return { ownerId: user.id, archivedAt: null };
  const teamIds = await getManagerTeamIds(user.id);
  return {
    archivedAt: null,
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
  if (isAdminRole(user.role)) return;
  if (isExecutiveRole(user.role)) {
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
  if (isAdminRole(user.role)) return;
  if (isExecutiveRole(user.role)) {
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
  if (isAdminRole(user.role)) return {};
  if (isExecutiveRole(user.role)) return { ownerId: user.id };
  const teamIds = await getManagerTeamIds(user.id);
  return { ownerId: { in: teamIds } };
}

/** Same scope for records that belong to a lead (calls, conversations). */
export async function buildLeadRelationWhere(user: AuthUser): Promise<Record<string, unknown>> {
  if (isAdminRole(user.role)) return {};
  const { archivedAt: _ignored, ...lead } = await buildLeadAccessWhere(user);
  return { lead };
}

/** Follow-ups, visits and similar records: by owner, or through a lead the user may access. */
export async function assertCanAccessOwned(
  user: AuthUser,
  record: { ownerId: string | null; leadId: string }
): Promise<void> {
  if (isAdminRole(user.role) || record.ownerId === user.id) return;
  const lead = await prisma.lead.findUnique({ where: { id: record.leadId }, select: { ownerId: true } });
  await assertCanAccessLead(user, lead ?? { ownerId: "" });
}
