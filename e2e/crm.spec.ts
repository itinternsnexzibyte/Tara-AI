import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

const ADMIN = { email: "admin.tara@gmail.com", password: "Admin@1234" };
const EXECUTIVE = { email: "executive.tara@gmail.com", password: "Executive@1234" };

const PAGES: Array<[path: string, heading: string]> = [
  ["/crm/leads", "Leads"],
  ["/crm/leads/duplicates", "Possible duplicates"],
  ["/crm/pipeline", "Pipeline"],
  ["/crm/conversations", "Conversations"],
  ["/crm/whatsapp", "Send a message"],
  ["/crm/calls", "Calls"],
  ["/crm/follow-ups", "Follow-ups"],
  ["/crm/site-visits", "Site visits"],
  ["/crm/sales", "Sales"],
  ["/crm/holds", "Unit holds"],
  ["/crm/properties", "Projects"],
  ["/crm/listings", "Listings"],
  ["/crm/submissions", "Owner submissions"],
  ["/crm/articles", "Articles"],
  ["/crm/marketing", "Marketing"],
  ["/crm/landing-pages", "Landing pages"],
  ["/crm/templates", "Message templates"],
  ["/crm/insights", "Insights"],
  ["/crm/reports", "Reports"],
  ["/crm/voice-agent", "Tara settings"],
  ["/crm/knowledge", "Tara's knowledge"],
  ["/crm/ai-department", "AI"],
  ["/crm/users", "Team and roles"],
  ["/crm/integrations", "Integrations"],
  ["/crm/settings", "Settings"],
  ["/crm/audit", "Audit log"],
  ["/crm/privacy", "Customer data"],
  ["/crm/account", "My account"],
];

async function login(page: Page, who: { email: string; password: string }) {
  await page.goto(`/crm/login/${who === EXECUTIVE ? "executive" : "admin"}`);
  await page.getByLabel(/work email/i).fill(who.email);
  await page.getByLabel(/password/i).fill(who.password);
  await page.getByRole("button", { name: /sign in to crm/i }).click();
  await expect(page).not.toHaveURL(/login/, { timeout: 20_000 });
}

test.describe.configure({ mode: "parallel" });
const HALVES = [PAGES.slice(0, 14), PAGES.slice(14)];
for (const [width, half] of [1440, 360].flatMap((w) => [0, 1].map((h) => [w, h] as const))) {
  test(`CRM screens, part ${half + 1}, open at ${width}px without errors or sideways scrolling`, async ({ page }) => {
    test.setTimeout(150_000);
    const problems: string[] = [];
    page.on("pageerror", (e) => problems.push(`${page.url()}: ${e.message}`));
    page.on("response", (r) => r.status() >= 400 && !r.url().includes("/auth/refresh") && problems.push(`${r.status()} ${r.url()}`));
    await page.setViewportSize({ width, height: 900 });
    await login(page, ADMIN);
    for (const [url, heading] of HALVES[half]!) {
      await page.goto(url);
      await expect(page.getByRole("heading", { level: 1, name: new RegExp(heading, "i") }), url).toBeVisible();
      await page.waitForLoadState("networkidle");
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      if (overflow > 1) problems.push(`${url} is ${overflow}px too wide`);
      if (process.env.SCREENSHOT_DIR) {
        await page.screenshot({ path: path.join(process.env.SCREENSHOT_DIR, `${url.split("/").slice(2).join("-")}-${width}.png`), fullPage: true });
      }
    }
    expect(problems).toEqual([]);
  });
}

test("a lead goes from entry to a completed visit", async ({ page }) => {
  const phone = `9${String(Date.now()).slice(-9)}`;
  await login(page, ADMIN);
  await page.goto("/crm/leads");
  await page.getByRole("button", { name: "Add lead" }).click();
  const add = page.getByRole("dialog");
  await add.getByLabel(/^Name/).fill("Browser Test Buyer");
  await add.getByLabel("Mobile number").fill(phone);
  await add.getByLabel("Project").selectOption({ index: 1 });
  await add.getByRole("checkbox").check();
  await add.getByRole("button", { name: "Add lead" }).click();
  await page.getByRole("link", { name: "Open Browser Test Buyer" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Browser Test Buyer" })).toBeVisible();

  await page.getByLabel("Add a note").fill("Wants a corner unit");
  await page.getByRole("button", { name: "Save note" }).click();
  await expect(page.getByText("Wants a corner unit").first()).toBeVisible();

  await page.getByRole("button", { name: "Site visit" }).click();
  // Minutes from the clock keep repeated runs from booking the same slot
  const slot = new Date(Date.now() + (3 + Math.floor(Math.random() * 300)) * 86_400_000);
  await page.getByLabel("Date and time").fill(`${slot.toISOString().slice(0, 10)}T11:00`);
  await page.getByRole("button", { name: "Schedule visit" }).click();
  await expect(page.getByText("Site visit scheduled.")).toBeVisible();

  await page.goto("/crm/site-visits");
  const row = page.getByRole("row", { name: new RegExp(phone) });
  await row.getByRole("button", { name: "Complete" }).click();
  await page.getByLabel("What happened?").fill("Liked the east-facing flat");
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(page.getByText(/Visit completed/)).toBeVisible();
});

test("an executive does not see or open administrator screens", async ({ page }) => {
  await login(page, EXECUTIVE);
  await expect(page.getByRole("link", { name: "Settings", exact: true })).toHaveCount(0);
  await page.goto("/crm/settings");
  await expect(page).toHaveURL(/\/my-day$/);
});

test("staff answer a website chat and the visitor sees the reply", async ({ browser }) => {
  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto("/");
  await visitor.getByRole("button", { name: "Open TARA AI assistant" }).click();
  const question = `Do you have a corner plot? ${Date.now()}`;
  await visitor.getByLabel("Type a message to Tara").fill(question);
  const asked = visitor.waitForRequest(/\/api\/chat\/sessions\/.+\/messages$/);
  await visitor.getByRole("button", { name: "Send" }).click();
  const chatId = (await asked).url().split("/").at(-2)!;
  await expect(visitor.getByText(question)).toBeVisible();

  const staff = await (await browser.newContext()).newPage();
  await login(staff, ADMIN);
  await staff.goto("/crm/conversations");
  await expect(staff.getByRole("button", { name: /Website visitor/ }).first()).toBeVisible();
  // Other tests chat with Tara at the same time, so the newest chat may not be this one
  await staff.goto(`/crm/conversations?id=${chatId}`);
  await expect(staff.getByLabel("Messages").getByText(question)).toBeVisible();
  await staff.getByRole("button", { name: "Take over" }).click();
  await staff.getByLabel("Your reply").fill("Yes, plot 12 is a corner plot.");
  await staff.getByRole("button", { name: "Send reply" }).click();
  await expect(visitor.getByText("Yes, plot 12 is a corner plot.")).toBeVisible({ timeout: 12_000 });
});
