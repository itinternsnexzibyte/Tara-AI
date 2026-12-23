import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";

const ROLES = [
  {
    key: "admin",
    name: "Admin",
    email: "admin.tara@gmail.com",
    password: "Admin@1234",
    expectedPath: /\/admin$/,
    expectedHeading: "Admin Dashboard",
  },
  {
    key: "manager",
    name: "Sales Manager",
    email: "manager.tara@gmail.com",
    password: "Manager@1234",
    expectedPath: /\/manager$/,
    expectedHeading: "Sales Manager Dashboard",
  },
  {
    key: "my-day",
    name: "Sales Executive",
    email: "executive.tara@gmail.com",
    password: "Executive@1234",
    expectedPath: /\/my-day$/,
    expectedHeading: "My Day",
  },
];

for (const role of ROLES) {
  test(`${role.name} logs in and lands on ${role.expectedHeading}`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/crm/login");
    await page.getByLabel(/work email/i).fill(role.email);
    await page.getByLabel(/password/i).fill(role.password);
    await page.getByRole("button", { name: /sign in to crm/i }).click();

    await expect(page).toHaveURL(role.expectedPath, { timeout: 20_000 });
    await expect(page.getByRole("heading", { name: role.expectedHeading })).toBeVisible();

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
