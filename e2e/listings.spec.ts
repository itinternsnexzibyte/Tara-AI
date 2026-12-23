import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

test.describe.configure({ mode: "parallel" });
const photo = (n: string) => `/images/projects/${n}.jpg`;

/** Adds a published property with everything filled in, and returns a way to take it away again. */
async function publish(request: APIRequestContext, title: string, extra: object = {}) {
  const { accessToken } = await (await request.post("/api/auth/login", { data: { email: "admin.tara@gmail.com", password: "Admin@1234" } })).json();
  const headers = { Authorization: `Bearer ${accessToken}` };
  const res = await request.post("/api/manage/listings", {
    headers,
    data: {
      title, propertyType: "GATED_COMMUNITY", locationName: "Tellapur", status: "PUBLISHED", pricePaise: 3_10_00_000_00,
      description: "A property that only the browser tests use.", areaValue: 3200, bedrooms: 4, bathrooms: 4, facing: "EAST",
      amenities: ["Clubhouse"], images: ["courtyard", "cedar", "orchard"].map(photo), floorPlans: [photo("greenfield")], latitude: 17.46, longitude: 78.28, ...extra,
    },
  });
  expect(res.status(), await res.text()).toBe(201);
  const { listing } = await res.json();
  return { listing, headers, withdraw: () => request.patch(`/api/manage/listings/${listing.id}`, { headers, data: { status: "ARCHIVED" } }) };
}
const cards = (page: Page) => page.getByRole("main").getByRole("article");
const count = (page: Page) => page.getByRole("status").filter({ hasText: /propert/ }).first();

test("filters narrow the results, live in the address and work with the back button", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/properties");
  const filters = page.getByRole("complementary", { name: "Filters" });
  await filters.getByLabel("Open Plots").check();
  await expect(page).toHaveURL(/propertyType=PLOT/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Open Plots for sale in Hyderabad");
  await filters.getByLabel("Lowest price").selectOption({ label: "₹25 lakh" });
  // ₹18,500 per sq yd for 267 sq yd is about ₹49.4 lakh, and a hidden price never matches
  await expect(cards(page)).toHaveCount(1);
  await expect(cards(page)).toContainText("₹18,500 per sq yd");
  await expect(cards(page)).toContainText("in total");
  await page.goBack();
  await expect(cards(page)).toHaveCount(2);
  await expect(filters.getByLabel("Open Plots")).toBeChecked();
  await page.getByRole("button", { name: "Remove Open Plots" }).click();
  await expect(page).toHaveURL(/\/properties\/?$/);
});

test("quick choices on a slow device are all kept", async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/properties");
  const filters = page.getByRole("complementary", { name: "Filters" });
  await expect(filters.getByLabel("Open Plots")).toBeVisible();
  await (await page.context().newCDPSession(page)).send("Emulation.setCPUThrottlingRate", { rate: 6 });
  await filters.evaluate((el) => {
    const boxes = [...el.querySelectorAll<HTMLInputElement>("input[type=checkbox]")];
    for (const name of ["Apartments", "Open Plots"]) boxes.find((b) => b.closest("label")?.textContent === name)!.click();
  });
  // Six times slower than this computer, which may itself be saving battery
  await expect(page).toHaveURL(/propertyType=APARTMENT(,|%2C)PLOT/, { timeout: 40_000 });
  await expect(filters.getByLabel("Apartments")).toBeChecked();
  await expect(filters.getByLabel("Open Plots")).toBeChecked();
  await expect(cards(page)).toHaveCount(4);
});

test("rentals stay apart from sales", async ({ page }) => {
  await page.goto("/properties");
  await expect(page.getByRole("main").getByText("per month")).toHaveCount(0);
  await page.getByRole("button", { name: "Rent", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Properties for rent in Hyderabad");
  await expect(cards(page).first()).toContainText("₹48,000 per month");
});

test("search, sorting, layout and pages work together", async ({ page }) => {
  await page.goto("/properties?limit=3&sort=price_asc&page=2");
  await expect(cards(page)).toHaveCount(3);
  const second = await cards(page).first().getByRole("heading").textContent();
  await page.getByRole("link", { name: "Page 1" }).click();
  await expect(cards(page).first().getByRole("heading")).not.toHaveText(second!);
  await page.getByRole("button", { name: "List" }).click();
  await expect(page).toHaveURL(/view=list/);
  await page.getByLabel("Search by area, title or reference").fill("THP-90001");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(cards(page)).toHaveCount(1);
  await expect(cards(page)).toContainText("Private Garden");
  await page.getByLabel("Search by area, title or reference").fill("nothing like this");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Nothing matches all of these filters" })).toBeVisible();
  await expect(page.getByRole("main").getByRole("link", { name: "Post your requirement" })).toHaveAttribute("href", "/post-your-requirement");
  // A mistyped link recovers instead of failing
  await page.goto("/properties?propertyType=CASTLE");
  await page.getByRole("alert").getByRole("button").click();
  await expect(cards(page).first()).toBeVisible();
});

test("phones get the filters in a drawer", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto("/properties");
  await page.getByRole("button", { name: "Filters" }).click();
  const drawer = page.getByRole("dialog", { name: "Filters" });
  await drawer.getByLabel("Luxury Villas").check();
  await drawer.getByRole("button", { name: /^Show \d+ propert/ }).click();
  await expect(drawer).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Filters (1)" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
});

test("a property shows its photographs, details and map, and an enquiry reaches the CRM", async ({ page, request }) => {
  await page.route("**/*openstreetmap.org/**", (r) => r.fulfill({ body: "map" }));
  const id = Date.now();
  const { listing, headers, withdraw } = await publish(request, `Browser test home ${id}`);
  await page.goto(`/properties/${listing.slug}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(listing.title);
  await expect(page.getByText("₹3.1 crore").first()).toBeVisible();
  for (const name of ["About this property", "Details", "Amenities", "Floor plans", "Location"]) await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Video" })).toHaveCount(0);

  const open = page.getByRole("button", { name: "Open photo 1" });
  await open.click();
  const box = page.getByRole("dialog", { name: /Photographs of/ });
  await page.keyboard.press("ArrowRight");
  await expect(box.getByText("Photo 2 of 3")).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await expect(box.getByText("Photo 3 of 3")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(box).toHaveCount(0);
  await expect(open).toBeFocused();

  const chat = await page.getByRole("complementary", { name: "Enquire" }).getByRole("link", { name: "WhatsApp" }).getAttribute("href");
  expect(chat).toMatch(/^https:\/\/wa\.me\/919248028888\?text=/);
  // The link uses the website's public address, whatever name the visitor used
  expect(decodeURIComponent(chat!)).toMatch(new RegExp(`${listing.referenceId}\\)\\. https?://[^/]+/properties/${listing.slug}`));

  await page.getByRole("button", { name: "Request Property Details" }).click();
  await expect(page.getByText("Enter a valid 10-digit mobile number.")).toBeVisible();
  await page.getByLabel(/Full name/).fill(`Listing Buyer ${id}`);
  await page.getByLabel(/Phone number/).fill(`8${String(id).slice(-9)}`);
  await page.getByLabel(/Message/).fill("Is parking included?");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Request Property Details" }).click();
  await expect(page.getByRole("heading", { name: "Request received" })).toBeVisible();
  const { items } = await (await request.get(`/api/leads?search=${encodeURIComponent(`Listing Buyer ${id}`)}`, { headers })).json();
  expect(items[0].aiSummary).toBe(`About ${listing.referenceId}: ${listing.title}\nIs parking included?`);

  await withdraw();
  await page.reload();
  await expect(page.getByRole("heading", { name: "This property is not available" })).toBeVisible();
});

test("a guest's favourites move to the account they register", async ({ page }) => {
  // Filtered so that a property another test adds and withdraws is never picked
  await page.goto("/properties?propertyType=APARTMENT");
  const saves = cards(page).getByRole("button", { name: /^Save / });
  const names = [await saves.nth(0).getAttribute("aria-label"), await saves.nth(1).getAttribute("aria-label")];
  await saves.nth(0).click();
  await saves.nth(1).click();
  await expect(page.getByRole("banner").getByRole("link", { name: "Favourites, 2 saved" }).first()).toBeVisible();
  await page.reload();
  await page.goto("/favourites");
  await expect(cards(page)).toHaveCount(2);
  await page.getByRole("main").getByRole("link", { name: "register" }).click();
  await page.getByLabel(/Full name/).fill("Favourite Tester");
  await page.getByLabel(/Email/).fill(`fav-${Date.now()}@example.com`);
  await page.getByLabel(/Password/).first().fill("Favourite@12345");
  await page.getByRole("button", { name: /create account/i }).click();
  await expect(page).toHaveURL(/\/favourites$/, { timeout: 20_000 });
  await expect(cards(page)).toHaveCount(2);
  await expect.poll(() => page.evaluate(() => localStorage.getItem("thp.favourites"))).toBeNull();
  await cards(page).getByRole("button", { name: names[0]!, exact: true }).click();
  await expect(cards(page)).toHaveCount(1);
  await page.reload();
  await expect(cards(page)).toHaveCount(1);
  await expect(cards(page).getByRole("button", { name: names[1]!, exact: true })).toBeVisible();
  // The next person at this computer starts empty
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole("banner").getByRole("button", { name: "Log out" }).click();
  await page.goto("/favourites");
  await expect(cards(page)).toHaveCount(0);
});

test("five taps in the same instant are all counted", async ({ page }) => {
  await page.goto("/properties");
  await page.waitForFunction(() => !(window as { taraReady?: unknown }).taraReady);
  // Before the page can redraw between them
  await cards(page).first().waitFor();
  await page.evaluate(() => [...document.querySelectorAll<HTMLButtonElement>('main button[aria-label^="Compare "]')].slice(0, 5).forEach((b) => b.click()));
  await expect(page.getByText("You can compare up to 4 properties.")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Compare /, pressed: true })).toHaveCount(4);
});

test("up to four properties can be compared", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/properties?maxPricePaise=2500000000");
  await expect(cards(page)).toHaveCount(5);
  const buttons = cards(page).getByRole("button", { name: /^Compare / });
  for (let i = 0; i < 5; i++) await buttons.nth(i).click();
  await expect(page.getByText("You can compare up to 4 properties.")).toBeVisible();
  await page.getByRole("region", { name: "Comparison" }).getByRole("link", { name: "Compare" }).click();
  const table = page.getByRole("table");
  await expect(table.getByRole("columnheader")).toHaveCount(4);
  await expect(table.getByRole("rowheader", { name: "Price" })).toBeVisible();
  await table.getByRole("button", { name: /^Remove / }).first().click();
  await expect(table.getByRole("columnheader")).toHaveCount(3);
  await page.setViewportSize({ width: 360, height: 780 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
});

test("until a property is published, the site leads to projects instead", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const none = { total: 0, page: 1, limit: 12, pages: 0, items: [] };
  await page.route(/\/api\/listings(\?|$)/, (r) => r.fulfill({ json: none }));
  await page.route("**/api/listings/facets*", async (r) => {
    const real = await (await r.fetch()).json();
    const empty = Object.fromEntries(Object.entries(real).map(([k, v]) => [k, Array.isArray(v) ? [] : v]));
    await r.fulfill({ json: { ...empty, total: 0 } });
  });
  // Pages arrive with their lists inside, so take those out and let the browser ask for them
  await page.route((url) => /^\/(properties|projects)?$/.test(url.pathname), async (r) => {
    if (r.request().resourceType() !== "document") return r.fallback();
    const response = await r.fetch();
    const html = (await response.text()).replace(/<script type="application\/json" id="tara-data">.*?<\/script>/s, "").replace(/<div id="root">.*<\/div>/s, '<div id="root"></div>');
    await r.fulfill({ response, body: html });
  });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(page.getByRole("banner").getByRole("link", { name: "Luxury Villas" })).toHaveAttribute("href", "/projects?propertyType=VILLA");
  await expect(page.getByRole("banner").getByRole("link", { name: "Rent", exact: true })).toHaveCount(0);
  await expect(page.locator('main a[href^="/projects/"]').first()).toBeVisible();
  await page.getByLabel("Property type").selectOption("VILLA");
  await page.getByRole("button", { name: "Search Properties" }).click();
  await expect(page).toHaveURL(/\/projects\?propertyType=VILLA$/);
  await expect(page.locator('main a[href^="/projects/"]').first()).toBeVisible();
  // The old extra options still reach the projects page under its own names
  await page.goto("/");
  await page.getByRole("button", { name: /more options/i }).click();
  await page.getByLabel("Name or reference").fill("3 BHK");
  await page.getByRole("button", { name: "Search Properties" }).click();
  await expect(page).toHaveURL(/\/projects\?search=3\+BHK$/);
  await expect(page.locator('main a[href^="/projects/"]').first()).toBeVisible();
  await page.goto("/properties");
  await expect(page.getByRole("main").getByRole("link", { name: /project/i }).first()).toBeVisible();
  expect(errors).toEqual([]);
});
