import { describe, expect, it } from "vitest";
import { areaToSqft, comparablePricePaise, formatListingPrice } from "./listings.js";
import { listingQuerySchema } from "./listing-schemas.js";

const RATE = 310_000 * 100;

describe("listing prices and areas", () => {
  it("normalises area units", () => {
    expect(areaToSqft(875, "SQYD")).toBe(7875);
    expect(areaToSqft(1, "ACRE")).toBe(43_560);
    expect(areaToSqft(0)).toBeNull();
  });

  it("turns a rate into a whole price for filters, and hides a price on request", () => {
    expect(comparablePricePaise({ pricePaise: RATE, priceUnit: "PER_SQYD", areaSqft: 7875 })).toBe(RATE * 875);
    expect(comparablePricePaise({ pricePaise: RATE, priceUnit: "PER_SQYD", areaSqft: null })).toBeNull();
    expect(comparablePricePaise({ pricePaise: RATE, priceUnit: "TOTAL", priceOnRequest: true })).toBeNull();
  });

  it("always shows the unit of a rate or rent", () => {
    expect(formatListingPrice({ pricePaise: RATE, priceUnit: "PER_SQYD" })).toBe("₹3,10,000 per sq yd");
    expect(formatListingPrice({ pricePaise: 22_000 * 100, priceUnit: "PER_MONTH" })).toBe("₹22,000 per month");
    expect(formatListingPrice({ pricePaise: 1.35e9, priceUnit: "TOTAL" })).toBe("₹1.35 crore");
    expect(formatListingPrice({ pricePaise: 1e9, priceUnit: "TOTAL", priceOnRequest: true })).toBe("Price on request");
  });

  it("reads lists and blanks from an address bar", () => {
    const q = listingQuerySchema.parse({ propertyType: "VILLA,PLOT", location: ["Kokapet", "Narsingi"], maxPricePaise: "", purpose: "" });
    expect(q).toMatchObject({ propertyType: ["VILLA", "PLOT"], location: ["Kokapet", "Narsingi"], page: 1, limit: 12, sort: "newest" });
    expect(q.maxPricePaise).toBeUndefined();
    expect(() => listingQuerySchema.parse({ propertyType: "CASTLE" })).toThrow();
  });
});
