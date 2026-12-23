import { expect, test, type Page } from "@playwright/test";

// Someone who has never been here
test.use({ storageState: { cookies: [], origins: [] } });

const gate = (page: Page) => page.getByRole("dialog", { name: "Enquire Now" });
const phone = () => `9${String(Date.now()).slice(-9)}`;

test("the website opens only after the form is filled in, and asks once", async ({ page }) => {
  await page.goto("/");
  await expect(gate(page)).toBeVisible();
  await expect(gate(page)).toContainText("The Hyderabad Properties");
  await expect(gate(page).getByLabel("Country", { exact: true })).toHaveValue("91");
  // No way around it: no close button, Escape, click beside it or keyboard
  await expect(gate(page).getByRole("button", { name: /close/i })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.mouse.click(5, 5);
  await expect(gate(page)).toBeVisible();
  await expect(page.locator("[inert] #main")).toBeAttached();
  await page.goto("/properties");
  await expect(gate(page)).toBeVisible();

  await gate(page).getByRole("button", { name: "Submit" }).click();
  await expect(gate(page).getByText("Please enter your full name.")).toBeVisible();
  await expect(gate(page).getByText("Enter a valid 10-digit mobile number.")).toBeVisible();
  await expect(gate(page).getByText("Please tick this so that we may contact you.")).toBeVisible();

  const number = phone();
  await gate(page).getByLabel("Full Name").fill("Welcome Visitor");
  await gate(page).getByLabel("Mobile no without country code").fill(number);
  await gate(page).getByLabel("Email").fill("welcome@example.com");
  await gate(page).getByLabel("Message", { exact: true }).fill("Is a 3 BHK available?");
  await gate(page).getByRole("checkbox").check();
  await gate(page).getByRole("button", { name: "Submit" }).click();

  const thanks = page.getByRole("dialog", { name: "Thank you, Welcome Visitor" });
  await expect(thanks).toContainText(new RegExp(`We will call you on \\+91${number} (within 5 minutes|by )`));
  await thanks.getByRole("button", { name: "Continue to the website" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("contentinfo").getByRole("link", { name: "About us" }).first().click();
  await expect(page).toHaveURL(/\/about$/);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.waitForLoadState("networkidle");
  await expect(gate(page)).toHaveCount(0);

  // Staff find the lead and its call
  await page.goto("/crm/login/admin");
  await page.getByLabel(/work email/i).fill("admin.tara@gmail.com");
  await page.getByLabel(/password/i).fill("Admin@1234");
  await page.getByRole("button", { name: /sign in to crm/i }).click();
  await expect(page).toHaveURL(/:\d+\/admin$/, { timeout: 20_000 });
  await page.goto("/crm/follow-ups");
  await expect(page.getByText("Call back: Welcome Visitor asked for a call").first()).toBeVisible();
});

test("legal texts and logins stay reachable, and signed-in people are not asked", async ({ page }) => {
  await page.goto("/about");
  await gate(page).getByRole("link", { name: "privacy policy" }).click();
  await expect(page).toHaveURL(/\/privacy$/);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.goto("/about");
  await gate(page).getByRole("link", { name: "Staff sign in" }).click();
  await page.getByRole("link", { name: "Manager login" }).click();
  await page.getByLabel(/work email/i).fill("manager.tara@gmail.com");
  await page.getByLabel(/password/i).fill("Manager@1234");
  await page.getByRole("button", { name: /sign in to crm/i }).click();
  await expect(page).toHaveURL(/:\d+\/manager$/, { timeout: 20_000 });
  await page.waitForLoadState("networkidle");
  await page.goto("/about");
  await page.waitForLoadState("networkidle");
  await expect(gate(page)).toHaveCount(0);
});

test("a fault on our side does not lock anyone out", async ({ page }) => {
  await page.route("**/api/public/enquiries", (route) => route.fulfill({ status: 503, json: { code: "DOWN", message: "Please try again." } }));
  await page.goto("/contact");
  await gate(page).getByLabel("Full Name").fill("Welcome Visitor");
  await gate(page).getByLabel("Country", { exact: true }).selectOption({ label: "SG - Singapore (+65)" });
  await gate(page).getByLabel("Mobile no without country code").fill("9123 4567");
  await gate(page).getByRole("checkbox").check();
  await expect(gate(page).getByRole("button", { name: "Continue without sending" })).toHaveCount(0);
  await gate(page).getByRole("button", { name: "Submit" }).click();
  await gate(page).getByRole("button", { name: "Continue without sending" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.reload();
  await expect(gate(page)).toBeVisible();
});
