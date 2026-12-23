import fs from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

const photo = path.join("apps", "web", "public", "images", "projects", "courtyard.jpg");
const mobile = () => `9${String(Date.now() + Math.floor(Math.random() * 1000)).slice(-9)}`;
const shoot = async (page: Page, name: string) => {
  const dir = process.env.SCREENSHOT_DIR;
  if (!dir) return;
  for (const width of [1440, 360]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(dir, `${name}-${width}.png`), fullPage: true });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `${name} at ${width}`).toBeLessThanOrEqual(1);
  }
  await page.setViewportSize({ width: 1280, height: 800 });
};
async function login(page: Page, email = "admin.tara@gmail.com", password = "Admin@1234") {
  await page.goto(`/crm/login/${email.split(".")[0]}`);
  await page.getByLabel(/work email/i).fill(email);
  await page.getByLabel(/password/i).fill(password);
  await page.getByRole("button", { name: /sign in to crm/i }).click();
  await expect(page).not.toHaveURL(/login/, { timeout: 20_000 });
}
/** A phone photo that says where it was taken. */
function photoWithLocation() {
  const jpeg = fs.readFileSync(photo);
  const body = Buffer.from("Exif\0\0GPS-SECRET-LOCATION");
  const head = Buffer.from([0xff, 0xe1, 0, body.length + 2]);
  return { name: "house.jpg", mimeType: "image/jpeg", buffer: Buffer.concat([jpeg.subarray(0, 2), head, body, jpeg.subarray(2)]) };
}

test("an owner's property is reviewed, edited, published, and then visited", async ({ browser }) => {
  test.setTimeout(150_000);
  const title = `Garden house ${Date.now()}`;
  const owner = await (await browser.newContext()).newPage();
  await owner.goto("/");
  await owner.getByRole("main").getByRole("link", { name: "List Your Property" }).click();
  await expect(owner).toHaveURL(/\/submit-your-property$/);
  const send = owner.getByRole("button", { name: "Send for review" });
  await send.click();
  await expect(owner.getByLabel(/^Title/)).toBeFocused();
  await expect(owner.getByText("Please tick this so that we may contact you.")).toBeVisible();
  await owner.getByLabel(/^Title/).fill(title);
  await owner.getByLabel(/^Kind of property/).selectOption("INDEPENDENT_HOUSE");
  await owner.getByLabel(/^Area/).fill("Kompally");
  await owner.getByLabel("Price in rupees").fill("12000000");
  await expect(owner.getByText("₹1.2 crore")).toBeVisible();
  await owner.getByLabel("Size").fill("200");
  await owner.getByLabel("Unit").selectOption("SQYD");
  await owner.getByLabel(/^Description/).fill("A family house with a garden on a quiet road.");
  await owner.getByLabel(/^Add photos/).setInputFiles(photoWithLocation());
  await expect(owner.getByRole("img", { name: /^Photo 1/ })).toBeVisible();
  await owner.getByLabel(/^Add photos/).setInputFiles(photo);
  await expect(owner.getByRole("img", { name: /^Photo 2/ })).toBeVisible();
  await owner.getByLabel(/^Add photos/).setInputFiles({ name: "notes.jpg", mimeType: "image/jpeg", buffer: Buffer.from("not a photo") });
  await expect(owner.getByText("notes.jpg is not a photo this browser can read.", { exact: false })).toBeVisible();
  await owner.getByLabel(/^Full name/).fill("Browser Test Owner");
  await owner.getByLabel(/^Phone number/).fill(mobile());
  await owner.getByRole("checkbox").check();
  await expect(owner.getByRole("main").getByRole("alert")).toHaveCount(0);
  await shoot(owner, "submit");
  await send.click();
  await expect(owner.getByRole("heading", { name: "We have your property" })).toBeFocused();
  const reference = await owner.getByText(/^SUB-/).textContent();

  const staff = await (await browser.newContext()).newPage();
  await login(staff);
  await staff.goto("/crm/submissions");
  await shoot(staff, "submissions");
  await staff.getByRole("button", { name: `Open ${title}` }).click();
  await expect(staff.getByText(reference!)).toBeVisible();
  const picture = staff.getByRole("img", { name: "Photo 1 from the owner" });
  await expect(picture).toBeVisible();
  expect(await picture.evaluate(async (img: HTMLImageElement) => (await (await fetch(img.src)).text()).includes("GPS-SECRET"))).toBe(false);
  await shoot(staff, "submission");
  await staff.getByRole("button", { name: "Approve" }).click();
  await staff.getByRole("link", { name: /^Open listing THP-/ }).click();

  await staff.getByRole("button", { name: "Publish" }).click();
  await expect(staff.getByRole("alert").first()).toBeVisible();
  await staff.getByRole("button", { name: "I have checked these" }).click();
  await staff.getByLabel("Price in rupees").fill("12500000");
  await expect(staff.getByRole("button", { name: "Publish" })).toBeDisabled();
  await staff.getByLabel("Bedrooms").fill("4");
  await staff.getByRole("button", { name: "Save details" }).click();
  await expect(staff.getByText("Listing saved.")).toBeVisible();
  await staff.getByLabel("Add photos").setInputFiles(photo);
  const added = staff.getByRole("img", { name: `${title}, photo 3` });
  await expect(added).toBeVisible();
  // Phones get a smaller copy, and it really exists
  const small = /^(\S+-s\.jpg) 800w, \S+-l\.jpg 2000w$/.exec((await added.getAttribute("srcset")) ?? "")?.[1];
  expect(small).toBeTruthy();
  const [copy, full] = await Promise.all([small!, small!.replace("-s.", "-l.")].map(async (url) => (await staff.request.get(url)).body()));
  expect(copy!.length).toBeGreaterThan(1000);
  expect(copy!.length).toBeLessThan(full!.length / 2);
  await staff.getByRole("button", { name: "Make photo 3 the cover" }).click();
  await expect(staff.getByText("Cover changed.")).toBeVisible();
  await shoot(staff, "listing-editor");
  await staff.getByRole("button", { name: "Publish" }).click();
  await expect(staff.getByText("Published. It is on the website now.")).toBeVisible();

  const address = (await staff.getByRole("link", { name: "View on website" }).getAttribute("href"))!;
  const buyer = await (await browser.newContext()).newPage();
  await buyer.goto(address);
  await expect(buyer.getByRole("heading", { level: 1, name: title })).toBeVisible();
  await expect(buyer.getByText("₹1.25 crore").first()).toBeVisible();
  await buyer.getByLabel(/^Full name/).fill(`Visitor ${title}`);
  await buyer.getByLabel(/^Phone number/).fill(mobile());
  await buyer.getByLabel(/^Preferred visit date/).fill(new Date(Date.now() + 6 * 86_400_000).toISOString().slice(0, 10));
  await buyer.getByRole("checkbox", { name: /may contact me/ }).check();
  await buyer.getByRole("button", { name: "Request Property Details" }).click();
  await expect(buyer.getByRole("heading", { name: "Request received" })).toBeVisible();
  await staff.goto("/crm/site-visits");
  await expect(staff.getByRole("row", { name: new RegExp(`Visitor ${title}`) })).toContainText("THP-");

  await staff.goto(`/crm/listings?q=${encodeURIComponent(title)}`);
  await shoot(staff, "listings");
  await staff.getByRole("button", { name: `Open ${title}` }).click();
  await staff.getByRole("button", { name: "Mark as sold" }).click();
  await expect(staff.getByText("Taken off the website.")).toBeVisible();
  await buyer.goto(address);
  await expect(buyer.getByRole("heading", { level: 1, name: title })).toHaveCount(0);
});

test("a requirement reaches staff, who then agree the place of a visit", async ({ browser, request }) => {
  const name = `Requirement ${Date.now()}`;
  const guest = await (await browser.newContext()).newPage();
  await guest.goto("/post-your-requirement?type=PLOT&area=Shamirpet");
  await expect(guest.getByLabel("Kind of property")).toHaveValue("PLOT");
  await expect(guest.getByLabel("Budget")).toHaveValue("");
  await guest.getByLabel("I want to").selectOption("RENT");
  await guest.getByLabel("Budget").selectOption("₹20,000–40,000 a month");
  await guest.getByLabel(/^Full name/).fill(name);
  await guest.getByLabel(/^Phone number/).fill(mobile());
  await guest.getByRole("checkbox").check();
  await shoot(guest, "requirement");
  await guest.getByRole("button", { name: "Send requirement" }).click();
  await expect(guest.getByRole("heading", { name: "We will start looking" })).toBeVisible();

  const other = `No place ${Date.now()}`;
  const booked = await request.post("/api/public/enquiries", {
    data: { name: other, phone: mobile(), preferredVisitDate: new Date(Date.now() + 8 * 86_400_000).toISOString().slice(0, 10), consentGranted: true },
  });
  expect(booked.ok()).toBe(true);

  const staff = await (await browser.newContext()).newPage();
  await login(staff);
  await staff.goto(`/crm/leads?search=${encodeURIComponent(name)}`);
  await staff.getByRole("link", { name }).click();
  await expect(staff.getByText(/Looking to rent/).first()).toBeVisible();
  await expect(staff.getByText("₹20,000–40,000 a month").first()).toBeVisible();

  await staff.goto("/crm/site-visits");
  const row = staff.getByRole("row", { name: new RegExp(other) });
  await expect(row).toContainText("Place to be agreed");
  await row.getByRole("button", { name: "Choose place" }).click();
  const dialog = staff.getByRole("dialog");
  await dialog.getByLabel("Visit to").selectOption("listing");
  await dialog.getByLabel(/^Property/).selectOption({ index: 1 });
  await dialog.getByRole("button", { name: /save|choose/i }).click();
  await expect(row).toContainText("THP-");
  await expect(row.getByRole("button", { name: "Choose place" })).toHaveCount(0);
});

test("staff write an article, and sales staff see none of the property screens", async ({ browser, request }) => {
  const title = `How to read a layout plan ${Date.now()}`;
  const staff = await (await browser.newContext()).newPage();
  await login(staff);
  await staff.goto("/crm/articles");
  await staff.getByRole("button", { name: "Write article" }).click();
  await staff.getByRole("dialog").getByLabel(/^Title/).fill(title);
  await staff.getByRole("dialog").getByRole("button", { name: "Start draft" }).click();
  await staff.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(staff.getByText("Write the article first")).toBeVisible();
  await staff.getByLabel(/^Summary/).fill("What each line on the plan means.");
  await staff.getByLabel("Article", { exact: true }).fill("The layout plan shows the plot, the road beside it and the open space.\n\n## Roads\n\nCheck the width.");
  await staff.getByLabel("Cover photo").setInputFiles(photo);
  await expect(staff.getByText("Cover photo added.")).toBeVisible();
  // Adding the cover must not lose what was typed
  await expect(staff.getByLabel(/^Summary/)).toHaveValue("What each line on the plan means.");
  await staff.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(staff.getByText("Published.", { exact: true })).toBeVisible();
  await shoot(staff, "article");
  const listed = await (await request.get("/api/articles")).json();
  expect(listed.items.map((a: { title: string }) => a.title)).toContain(title);

  const sales = await (await browser.newContext()).newPage();
  await login(sales, "executive.tara@gmail.com", "Executive@1234");
  await expect(sales.getByRole("link", { name: "Leads" }).first()).toBeVisible();
  for (const name of ["Listings", "Owner submissions", "Articles"]) await expect(sales.getByRole("link", { name })).toHaveCount(0);
});
