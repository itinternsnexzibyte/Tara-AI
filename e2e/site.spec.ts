import { expect, test } from "@playwright/test";

const PAGES = ["/", "/projects", "/about", "/contact", "/tara-ai", "/login", "/signup", "/no-such-page"];

for (const width of [1440, 360]) {
  test(`guests can open every public page at ${width}px without errors`, async ({ page }) => {
    const problems: string[] = [];
    page.on("console", (m) => {
      // A guest has no session to refresh, which the browser reports as a failed request
      if (m.type() === "error" && !m.location().url.includes("/api/auth/refresh")) problems.push(`${page.url()} ${m.text()}`);
    });
    page.on("pageerror", (e) => problems.push(`${page.url()} ${e.message}`));
    await page.setViewportSize({ width, height: 900 });
    for (const path of PAGES) {
      await page.goto(path);
      await expect(page).toHaveURL(new RegExp(`${path}/?$`));
      await expect(page.getByRole("heading").first()).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), path).toBeLessThanOrEqual(1);
      expect(await page.evaluate(() => [...document.images].filter((i) => i.complete && !i.naturalWidth).map((i) => i.src)), path).toEqual([]);
    }
    expect(problems).toEqual([]);
  });
}

test("a guest searches from the homepage and opens a property without signing in", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Property type").selectOption("VILLA");
  await page.getByRole("button", { name: "Search Properties" }).click();
  await expect(page).toHaveURL(/\/projects\?propertyType=VILLA/);
  await page.locator('main a[href^="/projects/"]').first().click();
  await expect(page).toHaveURL(/\/projects\/[\w-]+$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("the Buy menu opens, filters the open page and closes with Escape", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/projects?propertyType=PLOT");
  const buy = page.getByRole("button", { name: "Buy" });
  await buy.click();
  await page.keyboard.press("Escape");
  await expect(page.locator("#buy-menu")).toHaveCount(0);
  await expect(buy).toBeFocused();
  await buy.click();
  await page.locator("#buy-menu").getByRole("link", { name: /Apartments/ }).click();
  await expect(page).toHaveURL(/propertyType=APARTMENT/);
  await expect(page.locator("#buy-menu")).toHaveCount(0);
  await expect(page.getByLabel("Type", { exact: true })).toHaveValue("APARTMENT");
});

test("the mobile menu opens and navigates", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/");
  await page.getByRole("button", { name: "Open menu" }).click();
  await page.locator("#site-menu").getByRole("link", { name: "About Us" }).click();
  await expect(page).toHaveURL(/\/about$/);
  await expect(page.locator("#site-menu")).toHaveCount(0);
});

test("the old /home address keeps campaign tags", async ({ request }) => {
  const res = await request.get("/home?utm_source=google", { maxRedirects: 0 });
  expect(res.status()).toBe(301);
  expect(res.headers().location).toBe("/?utm_source=google");
});

test("the real contact details are shown and guests see no staff link in the header", async ({ page }) => {
  await page.goto("/contact");
  const main = page.getByRole("main");
  await expect(main.getByRole("link", { name: "+91 92480 28888" })).toHaveAttribute("href", "tel:+919248028888");
  await expect(main.getByRole("link", { name: "kishore@thehyderabadproperties.com" })).toBeVisible();
  await expect(page.getByRole("banner").getByRole("link", { name: "Staff CRM" })).toHaveCount(0);
  await expect(page.getByRole("contentinfo").getByRole("link", { name: "WhatsApp" })).toHaveAttribute("href", /^https:\/\/wa\.me\/919248028888\?text=/);
});

test("the homepage search uses the extra options", async ({ page }) => {
  await page.goto("/");
  const more = page.getByRole("button", { name: "More options" });
  await expect(page.getByLabel("Status")).toHaveCount(0);
  await more.click();
  await page.getByLabel("Project name or configuration").fill("3 BHK");
  await page.getByRole("button", { name: "Search Properties" }).click();
  await expect(page).toHaveURL(/\/projects\?search=3\+BHK$/);
  await expect(page.getByLabel("Name or configuration")).toHaveValue("3 BHK");
  await expect(page.locator('main a[href^="/projects/"]').first()).toBeVisible();
});

test("homepage areas open results, or the enquiry form when nothing is listed", async ({ page, request }) => {
  const { items } = (await (await request.get("/api/projects")).json()) as { items: Array<{ location: { name: string } }> };
  const listed = items.filter((p) => p.location.name === "Kokapet").length;
  await page.goto("/");
  const areas = page.getByRole("region", { name: "Where in Hyderabad?" });
  await expect(areas.getByRole("link", { name: "Kokapet" })).toContainText(listed === 1 ? "1 project" : `${listed} projects`);
  await areas.getByRole("link", { name: "Kokapet" }).click();
  await expect(page).toHaveURL(/location=Kokapet/);
  await page.goto("/");
  await areas.getByRole("link", { name: /Banjara Hills.*Post your requirement/ }).click();
  await expect(page.getByLabel("Preferred location")).toHaveValue("Banjara Hills");
});

test("the homepage shows everything with reduced motion, and the photographs can be paused", async ({ browser }) => {
  const still = await browser.newPage({ reducedMotion: "reduce" });
  await still.goto("/");
  await expect(still.getByRole("heading", { name: "Ready to Find Your Next Property in Hyderabad?" })).toBeVisible();
  await expect(still.locator(".reveal-wait")).toHaveCount(0);
  await expect(still.getByRole("button", { name: "Play the changing photographs" })).toBeVisible();
  await still.close();
  const moving = await browser.newPage();
  await moving.goto("/");
  await moving.getByRole("button", { name: "Pause the changing photographs" }).click();
  await expect(moving.getByRole("button", { name: "Play the changing photographs" })).toBeVisible();
  // Every section that waits to appear does appear once it is scrolled to
  await expect(moving.locator(".reveal").first()).toBeAttached();
  for (const block of await moving.locator(".reveal").all()) {
    await block.scrollIntoViewIfNeeded();
    await expect(block).toHaveCSS("opacity", "1");
  }
  await moving.close();
});
