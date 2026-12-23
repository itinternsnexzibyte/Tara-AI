import { ROLES, staffPortalFor } from "@tara/shared";
import { describe, expect, it } from "vitest";
import { getRoleDashboardPath } from "./roleRoutes.js";

describe("start page per role", () => {
  it("never sends a website customer to the CRM", () => {
    expect(getRoleDashboardPath("CUSTOMER")).toBe("/");
  });
  it("opens the dashboard of the login each role belongs to", () => {
    const pages = { admin: "/admin", manager: "/manager", executive: "/my-day" };
    for (const role of ROLES.filter((r) => r !== "CUSTOMER")) expect(getRoleDashboardPath(role)).toBe(pages[staffPortalFor(role)!]);
    expect([staffPortalFor("SUPPORT_ADMIN"), staffPortalFor("MARKETING_MANAGER"), staffPortalFor("FIELD_SALES_EXECUTIVE"), staffPortalFor("CUSTOMER")]).toEqual(["admin", "manager", "executive", null]);
  });
  it("gives every staff role a CRM start page", () => {
    for (const role of ROLES.filter((r) => r !== "CUSTOMER")) expect(["/admin", "/manager", "/my-day"]).toContain(getRoleDashboardPath(role));
  });
});
