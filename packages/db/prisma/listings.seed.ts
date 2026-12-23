import type { PrismaClient } from "@prisma/client";
import { areaToSqft, comparablePricePaise, lakhsToPaise, type AreaUnit, type PriceUnit } from "@tara/shared";

const photo = (name: string) => `/images/projects/${name}.jpg`;

/** Fictional individual properties for development. Every one says so in its description. */
const LISTINGS = [
  { ref: 90001, title: "4 BHK Villa with Private Garden", type: "VILLA", area: "Kokapet", lakhs: 850, size: 4800, beds: 4, baths: 5, facing: "EAST", furnishing: "SEMI_FURNISHED", image: "courtyard", featured: true, verified: true },
  { ref: 90002, title: "3 BHK Lake-Facing Apartment", type: "APARTMENT", area: "Narapally", lakhs: 92, size: 1680, beds: 3, baths: 3, facing: "NORTH_EAST", furnishing: "UNFURNISHED", image: "lakeview", featured: true, verified: true },
  { ref: 90003, title: "2 BHK Apartment near Metro", type: "APARTMENT", area: "Miyapur", lakhs: 64, size: 1150, beds: 2, baths: 2, facing: "WEST", furnishing: "UNFURNISHED", image: "cedar", possession: "UNDER_CONSTRUCTION" },
  { ref: 90004, title: "Corner Open Plot in Gated Layout", type: "PLOT", area: "Ghatkesar", rate: 18_500, size: 267, unit: "SQYD", facing: "EAST", image: "greenfield", verified: true },
  { ref: 90005, title: "Ground Floor Retail Space", type: "COMMERCIAL", area: "Kompally", lakhs: 210, size: 1900, image: "orchard" },
  { ref: 90006, title: "Independent House with Terrace", type: "INDEPENDENT_HOUSE", area: "Uppal", lakhs: 180, size: 240, unit: "SQYD", beds: 4, baths: 4, facing: "NORTH", image: "courtyard" },
  { ref: 90007, title: "Furnished 3 BHK for Rent", type: "APARTMENT", area: "Tellapur", rent: 48_000, size: 1850, beds: 3, baths: 3, facing: "EAST", furnishing: "FURNISHED", image: "cedar" },
  { ref: 90008, title: "Villa Plot, Price on Request", type: "PLOT", area: "Shamshabad", size: 400, unit: "SQYD", facing: "NORTH", image: "sunrise" },
  { ref: 90009, title: "Draft: 3 BHK Awaiting Photos", type: "APARTMENT", area: "Kokapet", lakhs: 140, size: 1900, beds: 3, baths: 3, status: "DRAFT" },
  { ref: 90010, title: "Sold: 2 BHK in Uppal", type: "APARTMENT", area: "Uppal", lakhs: 58, size: 1100, beds: 2, baths: 2, image: "orchard", status: "SOLD" },
] as const;

export async function seedListings(prisma: PrismaClient, locations: Record<string, string>): Promise<void> {
  for (const [i, raw] of LISTINGS.entries()) {
    const l: {
      ref: number; title: string; type: string; area: string; size: number; lakhs?: number; rate?: number; rent?: number; unit?: string;
      beds?: number; baths?: number; facing?: string; furnishing?: string; possession?: string; image?: string; featured?: boolean; verified?: boolean; status?: string;
    } = raw;
    const priceUnit: PriceUnit = l.rate ? "PER_SQYD" : l.rent ? "PER_MONTH" : "TOTAL";
    const pricePaise = l.lakhs ? lakhsToPaise(l.lakhs) : (l.rate ?? l.rent) ? (l.rate ?? l.rent)! * 100 : null;
    const areaUnit = (l.unit ?? "SQFT") as AreaUnit;
    const areaSqft = areaToSqft(l.size, areaUnit);
    const slug = `sample-${l.ref}`;
    const status = l.status ?? "PUBLISHED";
    await prisma.listing.upsert({
      where: { slug },
      update: {},
      create: {
        slug,
        referenceId: `THP-${l.ref}`,
        title: l.title,
        description: `Fictional sample property in ${l.area}, used for development only. It is not a real home and cannot be bought or rented.`,
        purpose: l.rent ? "RENT" : "SALE",
        propertyType: l.type,
        status,
        locationId: locations[l.area]!,
        pricePaise,
        priceUnit,
        priceOnRequest: !pricePaise,
        comparablePricePaise: comparablePricePaise({ pricePaise, priceUnit, areaSqft }),
        areaValue: l.size,
        areaUnit,
        areaSqft,
        bedrooms: l.beds,
        bathrooms: l.baths,
        facing: l.facing,
        furnishing: l.furnishing,
        possession: l.type === "PLOT" ? null : (l.possession ?? "READY"),
        amenitiesJson: JSON.stringify(l.type === "PLOT" ? ["Blacktop Roads", "Street Lights"] : ["Lift", "Car Parking", "24x7 Security"]),
        imagesJson: JSON.stringify(l.image ? [photo(l.image)] : []),
        featured: l.featured ?? false,
        verified: l.verified ?? false,
        verifiedAt: l.verified ? new Date() : null,
        // Different times, so that "newest first" always gives the same order
        publishedAt: status === "DRAFT" ? null : new Date(Date.UTC(2026, 0, 20 - i)),
      },
    });
  }
}
