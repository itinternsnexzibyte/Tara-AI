import { ROLES } from "@tara/shared";
import { describe, expect, it } from "vitest";
import { getRoleDashboardPath } from "./roleRoutes.js";

describe("start page per role", () => {
  it("never sends a website customer to the CRM", () => {
    expect(getRoleDashboardPath("CUSTOMER")).toBe("/home");
  });
  it("gives every staff role a CRM start page", () => {
    for (const role of ROLES.filter((r) => r !== "CUSTOMER")) expect(["/admin", "/manager", "/my-day"]).toContain(getRoleDashboardPath(role));
  });
});
