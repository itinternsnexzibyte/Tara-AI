import { describe, expect, it } from "vitest";
import { listingLd, listingSeo, resultsPath, resultsSeo, smallPhoto, type SeoListing } from "./index.js";

const plot: SeoListing = {
  slug: "corner-plot", referenceId: "THP-10001", title: "Corner plot", description: "A plot.", purpose: "SALE", propertyType: "PLOT",
  location: { name: "Kokapet", city: "Hyderabad" }, address: null, latitude: null, longitude: null,
  pricePaise: 45_000_00, priceUnit: "PER_SQYD", priceOnRequest: false, areaValue: 200, areaUnit: "SQYD", bedrooms: null, bathrooms: null, images: ["/uploads/a.webp"],
};
type Offer = { offers?: { price?: number; priceSpecification?: { price: number; unitCode: string } } };

describe("search engine details", () => {
  it("never presents a rate as the whole price", () => {
    const [ld] = listingLd("https://example.com", plot) as [Offer & { image: string[] }];
    expect(ld.offers?.price).toBeUndefined();
    expect(ld.offers?.priceSpecification).toMatchObject({ price: 45_000, unitCode: "YDK" });
    expect(ld.image).toEqual(["https://example.com/uploads/a.webp"]);
    expect(listingSeo(plot)).toEqual({ title: "Corner plot, Kokapet", description: "₹45,000 per sq yd. 200 sq yd. Kokapet, Hyderabad. Reference THP-10001." });
  });
  it("leaves the price out when it is on request", () => {
    const [ld] = listingLd("https://example.com", { ...plot, priceOnRequest: true, pricePaise: null }) as [Offer];
    expect(ld.offers).toBeUndefined();
  });
  it("gives one type in one area its own address and ignores other combinations", () => {
    expect(resultsPath({ rent: false, types: ["VILLA"], areas: ["Kokapet"] })).toBe("/properties?propertyType=VILLA&location=Kokapet");
    expect(resultsPath({ rent: false, types: ["VILLA", "PLOT"], areas: [], page: 1 })).toBe("/properties");
    expect(resultsPath({ rent: true, types: [], areas: [], page: 2 })).toBe("/properties?purpose=RENT&page=2");
    expect(resultsSeo({ rent: false, types: ["COMMERCIAL"], areas: [] }).title).toBe("Commercial property for sale in Hyderabad");
  });
  it("knows which photos have a small copy", () => {
    expect(smallPhoto("/uploads/listings/1-ab-l.webp")).toBe("/uploads/listings/1-ab-s.webp");
    expect(smallPhoto("/uploads/listings/1-ab.jpg")).toBeNull();
  });
});
