import { ADMIN_ROLES, MANAGER_ROLES, type Role } from "@tara/shared";

export function getRoleDashboardPath(role: Role): "/admin" | "/manager" | "/my-day" {
  if ((ADMIN_ROLES as readonly string[]).includes(role)) return "/admin";
  if ((MANAGER_ROLES as readonly string[]).includes(role)) return "/manager";
  return "/my-day";
}
