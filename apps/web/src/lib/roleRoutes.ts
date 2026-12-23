import { staffPortalFor, type Role } from "@tara/shared";

export function getRoleDashboardPath(role: Role): "/admin" | "/manager" | "/my-day" | "/" {
  const portal = staffPortalFor(role);
  if (!portal) return "/";
  return portal === "executive" ? "/my-day" : `/${portal}`;
}
