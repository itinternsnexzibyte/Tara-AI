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
