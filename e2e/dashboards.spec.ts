import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";

const ROLES = [
  {
    key: "admin",
    login: "Admin",
    sees: ["Admin Dashboard", "Team & Roles", "Settings", "Audit Log", "Customer Data", "Listings"],
    missing: ["Manager Dashboard", "My Day"],
    name: "Admin",
    email: "admin.tara@gmail.com",
    password: "Admin@1234",
    expectedPath: /:\d+\/admin$/,
    expectedHeading: "Admin Dashboard",
  },
  {
    key: "manager",
    login: "Manager",
    sees: ["Manager Dashboard", "Leads", "Hold Requests", "Owner submissions", "Reports"],
    missing: ["Admin Dashboard", "My Day", "Settings", "Audit Log", "Customer Data"],
    name: "Sales Manager",
    email: "manager.tara@gmail.com",
    password: "Manager@1234",
    expectedPath: /:\d+\/manager$/,
    expectedHeading: "Sales Manager Dashboard",
  },
  {
    key: "my-day",
    login: "Sales Executive",
    sees: ["My Day", "Leads", "Follow-ups", "Site visits"],
    missing: ["Admin Dashboard", "Manager Dashboard", "Team & Roles", "Settings", "Reports", "Owner submissions"],
    name: "Sales Executive",
    email: "executive.tara@gmail.com",
    password: "Executive@1234",
    expectedPath: /:\d+\/my-day$/,
    expectedHeading: "My Day",
  },
];

for (const role of ROLES) {
  test(`${role.name} logs in and lands on ${role.expectedHeading}`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/about");
    await page.getByRole("contentinfo").getByRole("link", { name: "Staff sign in" }).click();
    await expect(page.getByRole("heading", { name: "Staff sign in", level: 1 })).toBeVisible();
    await page.getByRole("link", { name: `${role.login} login` }).click();
    await expect(page.getByRole("heading", { name: `${role.login} login`, level: 1 })).toBeVisible();
    await page.getByLabel(/work email/i).fill(role.email);
    await page.getByLabel(/password/i).fill(role.password);
    await page.getByRole("button", { name: /sign in to crm/i }).click();

    await expect(page).toHaveURL(role.expectedPath, { timeout: 20_000 });
    await expect(page.getByRole("heading", { name: role.expectedHeading })).toBeVisible();

    const menu = page.getByRole("navigation", { name: "CRM navigation" });
    for (const name of role.sees) await expect(menu.getByRole("link", { name, exact: true })).toBeVisible();
    for (const name of role.missing) await expect(menu.getByRole("link", { name, exact: true })).toHaveCount(0);

    const outDir = process.env.SCREENSHOT_DIR;
    if (outDir) {
      fs.mkdirSync(outDir, { recursive: true });
      await page.waitForTimeout(600);
      await page.screenshot({ path: path.join(outDir, `${role.key}-1440.png`), fullPage: true });
      await page.setViewportSize({ width: 360, height: 800 });
      await page.waitForTimeout(300);
      await page.screenshot({ path: path.join(outDir, `${role.key}-360.png`), fullPage: true });
    }
  });
}

test("an admin account is sent from the manager login to its own", async ({ page }) => {
  await page.goto("/crm/login/manager");
  const signIn = async () => {
    await page.getByLabel(/work email/i).fill("admin.tara@gmail.com");
    await page.getByLabel(/password/i).fill("Admin@1234");
    await page.getByRole("button", { name: /sign in to crm/i }).click();
  };
  await signIn();
  await expect(page.getByRole("alert")).toContainText("This account belongs to the Admin login.");
  await expect(page).toHaveURL(/\/crm\/login\/manager$/);
  await page.getByRole("link", { name: "Go to the Admin login" }).click();
  await expect(page.getByLabel(/work email/i)).toHaveValue("");
  await signIn();
  await expect(page).toHaveURL(/:\d+\/admin$/, { timeout: 20_000 });
  await page.goto("/crm/login/nobody");
  await expect(page).toHaveURL(/:\d+\/admin$/);
});
