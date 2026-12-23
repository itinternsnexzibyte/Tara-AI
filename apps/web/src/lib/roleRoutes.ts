import { ADMIN_ROLES, isStaffRole, MANAGER_ROLES, type Role } from "@tara/shared";

export function getRoleDashboardPath(role: Role): "/admin" | "/manager" | "/my-day" | "/" {
  if (!isStaffRole(role)) return "/";
  if (ADMIN_ROLES.includes(role)) return "/admin";
  if (MANAGER_ROLES.includes(role)) return "/manager";
  return "/my-day";
}
