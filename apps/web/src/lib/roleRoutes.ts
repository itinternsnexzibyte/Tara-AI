import { ADMIN_ROLES, isStaffRole, MANAGER_ROLES, type Role } from "@tara/shared";

export function getRoleDashboardPath(role: Role): "/admin" | "/manager" | "/my-day" | "/home" {
  if (!isStaffRole(role)) return "/home";
  if (ADMIN_ROLES.includes(role)) return "/admin";
  if (MANAGER_ROLES.includes(role)) return "/manager";
  return "/my-day";
}
