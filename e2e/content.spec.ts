import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

async function shoot(page: Page, name: string) {
  if (!process.env.SCREENSHOT_DIR) return;
  test.slow();
  for (const width of [1440, 360]) {
    await page.setViewportSize({ width, height: width === 360 ? 800 : 900 });
    // Parts that wait for scrolling must be seen before the picture is taken
    for (const block of await page.locator(".reveal").all()) await block.scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(process.env.SCREENSHOT_DIR, `${name}-${width}.png`), fullPage: true });
  }
  await page.setViewportSize({ width: 1280, height: 800 });
}
async function staffToken(page: Page) {
  const res = await page.request.post("/api/auth/login", { data: { email: "admin.tara@gmail.com", password: "Admin@1234" } });
  return { Authorization: `Bearer ${((await res.json()) as { accessToken: string }).accessToken}` };
}

test("the company pages lead to each other from the footer", async ({ page }) => {
  await page.goto("/about");
  const footer = page.getByRole("contentinfo");
  for (const [name, url, heading] of [
    ["Privacy policy", "/privacy", "Privacy policy"],
    ["Terms and conditions", "/terms", "Terms and conditions"],
    ["News", "/news", "News and market insights"],
    ["Common questions", "/faqs", "Common questions"],
    ["About us", "/about", "We help people find their place in Hyderabad."],
  ] as const) {
    await footer.getByRole("link", { name, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${url}$`));
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
    await shoot(page, url.slice(1));
  }
});

test("a question opens with the keyboard", async ({ page }) => {
  await page.goto("/faqs");
  const answer = page.getByText("You can search, open every property", { exact: false });
  await expect(answer).toBeHidden();
  await page.locator("summary", { hasText: "Do I need an account" }).focus();
  await page.keyboard.press("Enter");
  await expect(answer).toBeVisible();
});

test("the contact page has a map, WhatsApp and a form that assumes nothing", async ({ page }) => {
  await page.goto("/contact?area=Kokapet");
  const main = page.getByRole("main");
  await expect(main.getByTitle("Map of our office in Madhapur")).toHaveAttribute("src", /openstreetmap\.org/);
  await expect(main.getByRole("link", { name: "Chat on WhatsApp" })).toHaveAttribute("href", /^https:\/\/wa\.me\/919248028888\?text=/);
  await expect(main.getByLabel("Preferred location")).toHaveValue("Kokapet");
  for (const name of ["Looking for", "Budget", "When"]) await expect(main.getByLabel(name, { exact: true })).toHaveValue("");
  await main.getByTitle("Map of our office in Madhapur").scrollIntoViewIfNeeded();
  await shoot(page, "contact");
  await main.getByLabel(/Full name/).fill("Contact Page Visitor");
  await main.getByLabel(/Mobile number/).fill(`9${String(Date.now()).slice(-9)}`);
  await main.getByRole("checkbox").click();
  await expect(main.getByRole("checkbox")).toBeChecked();
  const sent = page.waitForRequest("**/api/public/enquiries");
  await main.getByRole("button", { name: "Send enquiry" }).click();
  const body = (await sent).postDataJSON() as Record<string, unknown>;
  expect(body).not.toHaveProperty("budgetText");
  await expect(main.getByText("Enquiry received")).toBeVisible();
});

test("a published article appears as plain text and drafts stay hidden", async ({ page }) => {
  const headers = await staffToken(page);
  const id = Date.now();
  const setStatus = async (article: string, status: string) =>
    expect((await page.request.patch(`/api/manage/articles/${article}`, { headers, data: { status } })).ok()).toBe(true);
  const make = async (title: string, status: string) => {
    const res = await page.request.post("/api/manage/articles", {
      headers,
      data: { title, excerpt: "What to look at before you choose a plot.", body: "First paragraph.\n\n## Check the road\nIt must be on the approved layout.\n\n<b>Not bold</b>", category: "GUIDE" },
    });
    expect(res.ok(), await res.text()).toBe(true);
    const { id: article } = ((await res.json()) as { article: { id: string } }).article;
    await setStatus(article, status);
    return article;
  };
  const shown = await make(`Choosing a plot ${id}`, "PUBLISHED");
  const draft = await make(`Unfinished ${id}`, "DRAFT");
  await page.goto("/news");
  await expect(page.getByText(`Unfinished ${id}`)).toHaveCount(0);
  await shoot(page, "news-with-article");
  await page.getByRole("link", { name: `Choosing a plot ${id}` }).click();
  await expect(page.getByRole("heading", { level: 1, name: `Choosing a plot ${id}` })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "Check the road" })).toBeVisible();
  await expect(page.getByText("<b>Not bold</b>")).toBeVisible();
  await shoot(page, "article");
  for (const a of [shown, draft]) await setStatus(a, "ARCHIVED");
  await page.goto(`/news/choosing-a-plot-${id}`);
  await expect(page.getByRole("heading", { name: "This address leads nowhere." })).toBeVisible();
});

test("a family link shows the shortlist", async ({ page }) => {
  const headers = await staffToken(page);
  const { items } = (await (await page.request.get("/api/projects")).json()) as { items: Array<{ id: string; slug: string }> };
  const project = items.find((p) => p.slug === "lakeview-residency")!;
  const res = await page.request.post("/api/share-links", { headers, data: { label: "Weekend shortlist", projectId: project.id } });
  expect(res.ok(), await res.text()).toBe(true);
  const { sharePath } = (await res.json()) as { sharePath: string };
  await page.goto(sharePath);
  await expect(page.getByRole("heading", { level: 1, name: "Weekend shortlist" })).toBeVisible();
  await expect(page.getByRole("link", { name: "See the project" })).toHaveAttribute("href", "/projects/lakeview-residency");
  await shoot(page, "family-share");
  await page.goto("/share/not-a-real-link");
  await expect(page.getByText("This link no longer works")).toBeVisible();
});

test("old addresses reach the new pages in a browser", async ({ page, request }) => {
  const old = await request.get("/submit-your-proprty/?utm_source=google", { maxRedirects: 0 });
  expect([old.status(), old.headers().location]).toEqual([301, "/submit-your-property?utm_source=google"]);
  for (const [from, to] of [["/contact-us/", /\/contact\/?$/], ["/property/sample-90001/", /\/properties\/sample-90001$/], ["/property-type/villa/", /\/properties\/?\?propertyType=VILLA$/], ["/category/news/", /\/news\/?$/]] as const) {
    await page.goto(from);
    await expect(page).toHaveURL(to);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  }
});

test("Tara answers about the open property and links to others", async ({ page }) => {
  const { items } = (await (await page.request.get("/api/listings?propertyType=VILLA&purpose=SALE&limit=1")).json()) as { items: Array<{ slug: string; title: string; referenceId: string }> };
  const villa = items[0]!;
  await page.goto(`/properties/${villa.slug}`);
  await page.getByRole("button", { name: "Open TARA AI assistant" }).click();
  const chat = page.getByRole("dialog", { name: "TARA AI assistant chat" });
  const say = async (text: string) => {
    await chat.getByLabel("Type a message to Tara").fill(text);
    await chat.getByRole("button", { name: "Send" }).click();
  };
  await say("What is the price?");
  await expect(chat.getByText(villa.referenceId, { exact: false }).last()).toBeVisible();
  await say("Do you have an open plot?");
  const other = chat.locator('a[href^="/properties/"]').last();
  await expect(other).not.toHaveAttribute("href", `/properties/${villa.slug}`);
  if (process.env.SCREENSHOT_DIR) {
    for (const width of [1440, 360]) {
      await page.setViewportSize({ width, height: 800 });
      await page.screenshot({ path: path.join(process.env.SCREENSHOT_DIR, `tara-${width}.png`) });
    }
  }
  const href = (await other.getAttribute("href"))!;
  await other.click();
  await expect(page).toHaveURL(new RegExp(`${href}$`));
});
