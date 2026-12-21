import type { Role } from "@tara/shared";

export function getRoleDashboardPath(role: Role): "/admin" | "/manager" | "/my-day" {
  if (role === "ADMIN") return "/admin";
  if (role === "MANAGER") return "/manager";
  return "/my-day";
}
