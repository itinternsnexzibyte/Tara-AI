import { expect, test } from "@playwright/test";

const PAGES = ["/", "/properties", "/properties/sample-90001", "/favourites", "/compare", "/projects", "/submit-your-property", "/post-your-requirement", "/about", "/contact", "/news", "/faqs", "/privacy", "/terms", "/tara-ai", "/login", "/signup", "/no-such-page"];

for (const width of [1440, 360]) {
  test(`guests can open every public page at ${width}px without errors`, async ({ page }) => {
    const problems: string[] = [];
    page.on("console", (m) => {
      // A guest has no session to refresh, which the browser reports as a failed request
      if (m.type() === "error" && !/\/(api\/auth\/refresh|no-such-page)$/.test(m.location().url)) problems.push(`${page.url()} ${m.text()}`);
    });
    page.on("pageerror", (e) => problems.push(`${page.url()} ${e.message}`));
    await page.setViewportSize({ width, height: 900 });
    for (const path of PAGES) {
      expect((await page.goto(path))?.status(), path).toBe(path === "/no-such-page" ? 404 : 200);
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
  await expect(page).toHaveURL(/\/properties\?propertyType=VILLA/);
  await page.getByRole("main").getByRole("article").getByRole("heading").getByRole("link").first().click();
  await expect(page).toHaveURL(/\/properties\/[\w-]+$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("the Buy menu opens, filters the open page and closes with Escape", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/properties?propertyType=PLOT");
  const buy = page.getByRole("banner").getByRole("button", { name: "Buy" });
  await buy.click();
  await page.keyboard.press("Escape");
  await expect(page.locator("#buy-menu")).toHaveCount(0);
  await expect(buy).toBeFocused();
  await buy.click();
  await page.locator("#buy-menu").getByRole("link", { name: /Apartments/ }).click();
  await expect(page).toHaveURL(/propertyType=APARTMENT/);
  await expect(page.locator("#buy-menu")).toHaveCount(0);
  await expect(page.getByRole("complementary", { name: "Filters" }).getByLabel("Apartments")).toBeChecked();
  await expect(page.getByRole("complementary", { name: "Filters" }).getByLabel("Open Plots")).not.toBeChecked();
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
  await page.getByLabel("Bedrooms").selectOption("3");
  await page.getByLabel("Name or reference").fill("garden");
  await page.getByRole("button", { name: "Search Properties" }).click();
  await expect(page).toHaveURL(/\/properties\?.*bedrooms=3.*q=garden/);
  await expect(page.getByRole("main").getByRole("article")).toContainText(["Private Garden"]);
});

test("homepage areas open results, or the enquiry form when nothing is listed", async ({ page, request }) => {
  const { total: listed } = (await (await request.get("/api/listings?location=Kokapet&purpose=SALE")).json()) as { total: number };
  await page.goto("/");
  const areas = page.getByRole("region", { name: "Where in Hyderabad?" });
  await expect(areas.getByRole("link", { name: "Kokapet" })).toContainText(listed === 1 ? "1 property" : `${listed} properties`);
  await areas.getByRole("link", { name: "Kokapet" }).click();
  await expect(page).toHaveURL(/\/properties\?location=Kokapet/);
  // Nothing is listed here, but a project is
  await page.goto("/");
  await expect(areas.getByRole("link", { name: "Tellapur" })).toContainText(/1 (project|property)/);
  await page.goto("/");
  await areas.getByRole("link", { name: /Banjara Hills.*Post your requirement/ }).click();
  await expect(page.getByLabel("Preferred areas")).toHaveValue("Banjara Hills");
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

test("the page stays where the visitor scrolled while its script was loading", async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/assets/*.js", async (route) => {
    await held;
    await route.continue();
  });
  await page.goto("/about", { waitUntil: "commit" });
  const link = page.getByRole("contentinfo").getByRole("link", { name: "Staff sign in" });
  await link.scrollIntoViewIfNeeded();
  const before = await page.evaluate(() => scrollY);
  expect(before).toBeGreaterThan(300);
  release();
  await page.waitForFunction(() => !(window as { taraReady?: unknown }).taraReady);
  await page.waitForLoadState("networkidle");
  expect(Math.abs((await page.evaluate(() => scrollY)) - before)).toBeLessThan(50);
  // Going to another page still starts at its top
  await page.getByRole("contentinfo").getByRole("link", { name: "Contact" }).first().click();
  await expect(page).toHaveURL(/\/contact$/);
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
});

test("a builder's logo opens their projects, and a project opens its details", async ({ page }) => {
  await page.goto("/");
  const wall = page.getByRole("region", { name: "The Names Behind the Skyline." });
  await wall.scrollIntoViewIfNeeded();
  await wall.getByRole("button", { name: "Pause the logos" }).click();
  await expect(wall.getByRole("button", { name: "Play the logos" })).toBeVisible();
  await wall.getByRole("button", { name: /^See all \d+ builders$/ }).click();
  await wall.getByRole("link", { name: /My Home Constructions/ }).click();
  await expect(page).toHaveURL(/\/builders\/my-home-constructions$/);
  await expect(page.getByRole("heading", { level: 1, name: "My Home Constructions" })).toBeVisible();
  const project = page.getByRole("main").getByRole("listitem").getByRole("link").first();
  const name = await project.innerText();
  await project.click();
  await expect(page).toHaveURL(/\/projects\/[\w-]+$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(name);
});
