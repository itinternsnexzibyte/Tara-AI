import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

test.describe.configure({ mode: "parallel" });
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");

async function login(page: Page) {
  await page.goto("/crm/login/admin");
  await page.getByLabel(/work email/i).fill("admin.tara@gmail.com");
  await page.getByLabel(/password/i).fill("Admin@1234");
  await page.getByRole("button", { name: /sign in to crm/i }).click();
  await expect(page).not.toHaveURL(/login/, { timeout: 20_000 });
}
async function shoot(page: Page, name: string) {
  if (!process.env.SCREENSHOT_DIR) return;
  test.slow();
  for (const width of [1440, 360]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `${name} at ${width}`).toBeLessThanOrEqual(1);
    await page.screenshot({ path: path.join(process.env.SCREENSHOT_DIR, `${name}-${width}.png`), fullPage: true });
  }
  await page.setViewportSize({ width: 1280, height: 800 });
}

test("a landing page is built, visited from an ad and its enquiry reaches the CRM", async ({ browser }) => {
  const id = Date.now();
  const staff = await (await browser.newContext()).newPage();
  await login(staff);
  await staff.goto("/crm/landing-pages");
  await staff.getByRole("button", { name: "New page" }).click();
  await staff.getByLabel("Headline").fill(`Weekend launch ${id}`);
  await staff.getByLabel("Project").selectOption({ label: "Lakeview Residency" });
  await staff.getByRole("button", { name: "Save" }).click();
  await expect(staff.getByRole("link", { name: `Weekend launch ${id}` })).toBeVisible();
  const download = staff.waitForEvent("download");
  await staff.getByRole("row", { name: new RegExp(String(id)) }).getByRole("button", { name: "QR code" }).click();
  expect((await download).suggestedFilename()).toContain("qr.svg");

  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto(`/lp/weekend-launch-${id}?utm_source=meta_ads&utm_campaign=launch-${id}`);
  await expect(visitor.getByRole("heading", { level: 1, name: `Weekend launch ${id}` })).toBeVisible();
  await shoot(visitor, "public-landing");
  await visitor.getByLabel(/Full name/).fill(`Ad Visitor ${id}`);
  await visitor.getByLabel(/Mobile number/).fill(`9${String(id).slice(-9)}`);
  await visitor.getByRole("checkbox").check();
  await visitor.getByRole("main").getByRole("button", { name: "Book a site visit" }).click();
  await expect(visitor.getByText("Enquiry received")).toBeVisible();

  await staff.goto(`/crm/leads?search=${encodeURIComponent(`Ad Visitor ${id}`)}`);
  await staff.getByRole("link", { name: `Ad Visitor ${id}` }).click();
  await expect(staff.getByText(`launch-${id}`, { exact: true })).toBeVisible();
  await expect(staff.getByText(/Landing page/).first()).toBeVisible();
  await shoot(staff, "lead-detail");
});

test("a customer moves a visit from the visit pass", async ({ browser, request }) => {
  const { items } = (await (await request.get("/api/projects")).json()) as { items: Array<{ id: string }> };
  const booked = await request.post("/api/public/enquiries", {
    data: { name: "Visit Pass Buyer", phone: `9${String(Date.now()).slice(-9)}`, projectId: items[0]!.id, preferredVisitDate: new Date(Date.now() + 3 * 86_400_000).toISOString(), consentGranted: true, source: "WEBSITE" },
  });
  expect(booked.ok()).toBe(true);
  const staff = await (await browser.newContext({ permissions: ["clipboard-read", "clipboard-write"] })).newPage();
  await login(staff);
  await staff.goto("/crm/site-visits");
  await staff.getByRole("button", { name: "Copy pass" }).first().click();
  const link = await staff.evaluate(() => navigator.clipboard.readText());
  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto(link);
  await shoot(visitor, "visit-pass");
  await visitor.getByRole("button", { name: "Change time" }).click();
  const day = new Date(Date.now() + (5 + Math.floor(Math.random() * 300)) * 86_400_000).toISOString().slice(0, 10);
  await visitor.getByLabel("New date and time").fill(`${day}T12:00`);
  await visitor.getByRole("button", { name: "Request this time" }).click();
  await expect(visitor.getByText("New time requested. Our team will confirm it.")).toBeVisible();
});

test("a project is added, gets a unit and a photo, and shows on the website", async ({ page }) => {
  const name = `Test Towers ${Date.now()}`;
  await login(page);
  await page.goto("/crm/properties");
  await page.getByRole("button", { name: "Add project" }).click();
  const form = page.getByRole("dialog");
  await form.getByLabel(/^Name/).fill(name);
  await form.getByLabel(/^Location/).fill("Uppal");
  await form.getByLabel(/^Address/).fill("Main road, Uppal");
  await form.getByLabel(/^Lowest price/).fill("55.5");
  await form.getByLabel(/^Highest price/).fill("80");
  await form.getByLabel(/^Smallest area/).fill("900");
  await form.getByLabel(/^Largest area/).fill("1400");
  await form.getByLabel(/^Description/).fill("Two towers close to the metro station.");
  await form.getByRole("button", { name: "Add project" }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();

  await page.getByRole("button", { name: "Add unit" }).click();
  await form.getByLabel(/^Unit number/).fill("A-101");
  await form.getByLabel(/^Type/).fill("2 BHK");
  await form.getByLabel(/^Area/).fill("950");
  await form.getByLabel(/^Price/).fill("56");
  await form.getByRole("button", { name: "Add unit" }).click();
  await expect(page.getByRole("cell", { name: "₹56 lakh" })).toBeVisible();

  await page.locator('input[type="file"]').setInputFiles({ name: "photo.png", mimeType: "image/png", buffer: PNG });
  await page.getByRole("button", { name: "Upload" }).click();
  await expect(page.getByRole("img", { name: `${name}, photo 1` })).toBeVisible();
  await shoot(page, "project-admin");

  await page.goto(`/projects/${name.toLowerCase().replace(/ /g, "-")}`);
  await expect(page.getByRole("img", { name })).toBeVisible();
  await shoot(page, "public-project");

  await page.goto("/crm/properties");
  await page.getByRole("row", { name: new RegExp(name) }).getByRole("button", { name: "Open" }).click();
  await page.getByRole("button", { name: "Edit project" }).click();
  await form.getByLabel("Status").selectOption("ARCHIVED");
  await form.getByRole("button", { name: "Save" }).click();
  await expect(form).toBeHidden();
});

test("templates and knowledge need approval before use", async ({ page }) => {
  const id = Date.now();
  await login(page);
  await page.goto("/crm/templates");
  await page.getByRole("button", { name: "New template" }).click();
  await page.getByRole("dialog").getByLabel(/^Name/).fill(`Greeting ${id}`);
  await page.getByRole("dialog").getByLabel("Message").fill("Hello {{name}}, thank you for your interest in {{project}}.");
  await page.getByRole("button", { name: "Save" }).click();
  await page.goto("/crm/whatsapp");
  await expect(page.getByLabel("Approved template")).not.toContainText(`Greeting ${id}`);
  await page.goto("/crm/templates");
  await page.getByRole("button", { name: "Approve", exact: true }).first().click();
  await expect(page.getByText("Template approved.")).toBeVisible();
  await page.goto("/crm/whatsapp");
  await expect(page.getByLabel("Approved template")).toContainText(`Greeting ${id}`);

  await page.goto("/crm/knowledge");
  await page.getByRole("button", { name: "Upload document" }).click();
  await page.getByRole("dialog").locator('input[type="file"]').setInputFiles({ name: "faq.txt", mimeType: "text/plain", buffer: Buffer.from("Visitor parking is available at the main gate every day.") });
  await page.getByRole("dialog").getByLabel(/^Title/).fill(`Parking ${id}`);
  await page.getByRole("button", { name: "Upload", exact: true }).click();
  await expect(page.getByText(/1 entries were made/)).toBeVisible();
  await expect(page.getByRole("heading", { name: `Parking ${id}`, level: 2 })).toBeVisible();
});
