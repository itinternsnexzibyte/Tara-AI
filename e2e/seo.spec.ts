import { expect, test } from "@playwright/test";

const PAGES = ["/", "/properties", "/properties/sample-90001", "/projects", "/projects/lakeview-residency", "/about", "/contact", "/faqs"];

test("public pages can be read without any script", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  for (const url of PAGES) {
    await page.goto(url);
    await expect(page.getByRole("heading", { level: 1 }), url).toBeVisible();
    await expect(page.getByRole("contentinfo"), url).toBeAttached();
  }
  await page.goto("/properties");
  await page.getByRole("link", { name: "4 BHK Villa with Private Garden" }).click();
  await expect(page).toHaveURL(/\/properties\/sample-90001$/);
  await context.close();
});

test("the browser takes over each page exactly as the server drew it", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (err) => problems.push(err.message));
  // Guests have no session yet, so that one answer is expected
  page.on("console", (m) => m.type() === "error" && !m.text().includes("401") && problems.push(m.text()));
  // A returning visitor's browser knows things the server does not
  await page.addInitScript(() => localStorage.setItem("thp.favourites", '["one"]'));
  for (const url of PAGES) {
    const asked: string[] = [];
    const listen = (r: { url(): string }) => void (/\/api\/(listings|projects)/.test(r.url()) && asked.push(r.url()));
    page.on("request", listen);
    await page.goto(url);
    await page.waitForLoadState("networkidle");
    page.off("request", listen);
    expect(problems, url).toEqual([]);
    // Everything these pages show came with the page
    expect(asked, url).toEqual([]);
  }
});

test("search details follow the visitor from page to page", async ({ page }) => {
  const canonical = page.locator('link[rel="canonical"]');
  const data = page.locator("#tara-json-ld");
  await page.goto("/properties");
  await page.getByRole("link", { name: "4 BHK Villa with Private Garden" }).click();
  await expect(page).toHaveTitle("4 BHK Villa with Private Garden, Kokapet | The Hyderabad Properties");
  await expect(canonical).toHaveAttribute("href", /\/properties\/sample-90001$/);
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", /^4 BHK Villa/);
  // Scripts have no visible text, so read the contents directly
  await expect.poll(() => data.textContent()).toContain("RealEstateListing");
  await page.goto("/login");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex");
  await expect(canonical).toHaveCount(0);
  for (const url of ["/no-such-page", "/projects/none", "/properties/none"]) {
    expect((await page.goto(url))?.status(), url).toBe(404);
    await expect(page.getByRole("heading", { level: 1 }), url).toBeVisible();
  }
});

test("nothing keeps moving for people who ask for less motion", async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Play the changing photographs" })).toBeVisible();
  await expect(page.locator(".reveal-wait")).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").length)).toBe(0);
  await context.close();
});

test("taps and typing before the script arrives are carried out, and stay out of the address", async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((done) => (release = done));
  await page.route(/\/assets\/index-.*\.js$/, async (r) => {
    await held;
    await r.continue();
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/properties", { waitUntil: "commit" });
  const filters = page.getByRole("complementary", { name: "Filters" });
  for (const name of ["Apartments", "Open Plots"]) await filters.getByText(name, { exact: true }).click();
  await expect(page).toHaveURL(/\/properties$/);
  release();
  await expect(page).toHaveURL(/propertyType=APARTMENT(,|%2C)PLOT/);
  await expect(filters.getByLabel("Apartments")).toBeChecked();
  await expect(filters.getByLabel("Open Plots")).toBeChecked();

  let releaseContact = () => {};
  const heldAgain = new Promise<void>((done) => (releaseContact = done));
  await page.unroute(/\/assets\/index-.*\.js$/);
  await page.route(/\/assets\/index-.*\.js$/, async (r) => {
    await heldAgain;
    await r.continue();
  });
  await page.goto("/contact", { waitUntil: "commit" });
  const main = page.getByRole("main");
  await main.getByLabel(/Full name/).fill("Early Visitor");
  await main.getByLabel(/Mobile number/).fill("9000000001");
  await main.getByLabel("Budget", { exact: true }).selectOption({ index: 1 });
  const budget = await main.getByLabel("Budget", { exact: true }).inputValue();
  await main.getByRole("button", { name: "Send enquiry" }).click();
  await expect(page).toHaveURL(/\/contact$/);
  releaseContact();
  // Consent was not given, so the form answers that instead of sending
  await expect(main.getByText("Please confirm communication consent")).toBeVisible();
  await expect(main.getByLabel(/Full name/)).toHaveValue("Early Visitor");
  await expect(main.getByLabel(/Mobile number/)).toHaveValue("9000000001");
  await expect(main.getByLabel("Budget", { exact: true })).toHaveValue(budget);
  const sent = page.waitForRequest("**/api/public/enquiries");
  await main.getByRole("checkbox").check();
  await main.getByRole("button", { name: "Send enquiry" }).click();
  expect((await sent).postDataJSON()).toMatchObject({ name: "Early Visitor" });
});

test("the Escape key keeps its place among taps made before the script arrives", async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((done) => (release = done));
  await page.route(/\/assets\/index-.*\.js$/, async (r) => {
    await held;
    await r.continue();
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/properties", { waitUntil: "commit" });
  const buy = page.getByRole("banner").getByRole("button", { name: "Buy" });
  await buy.click();
  await page.keyboard.press("Escape");
  await buy.click();
  release();
  await expect(page.locator("#buy-menu")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#buy-menu")).toHaveCount(0);
});
