import { areaToSqft, parseBudgetRange, type AreaUnit, type FACINGS, type PriceUnit, type PropertyType } from "@tara/shared";

/** The parts of a RealHomes property that the WordPress API returns and the import uses. */
export interface WpProperty {
  id: number;
  slug: string;
  link: string;
  modified: string;
  title: { rendered: string };
  content: { rendered: string };
  featured_media: number;
  "property-types"?: number[];
  "property-cities"?: number[];
  "property-statuses"?: number[];
  "property-features"?: number[];
  property_meta: Record<string, unknown>;
}

export interface WpTerms {
  /** Every term name by id, whatever its taxonomy. */
  names: Map<number, string>;
  /** Names of all areas the old site knew, used to spot one in a title. */
  areas: string[];
}

export interface MappedListing {
  legacyWpId: number;
  slug: string;
  referenceId: string;
  title: string;
  description: string;
  purpose: "SALE" | "RENT";
  propertyType: PropertyType;
  locationName: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  pricePaise: number | null;
  priceUnit: PriceUnit;
  areaValue: number | null;
  areaUnit: AreaUnit;
  bedrooms: number | null;
  bathrooms: number | null;
  facing: (typeof FACINGS)[number] | null;
  amenities: string[];
  notes: string[];
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const codePoint = (n: number) => (n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : "");
const decode = (s: string) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (whole, e: string) =>
    /^#x/i.test(e) ? codePoint(parseInt(e.slice(2), 16)) : e[0] === "#" ? codePoint(Number(e.slice(1))) : (ENTITIES[e.toLowerCase()] ?? whole)
  );

/** Plain paragraphs. Tags are removed before entities are decoded, so escaped markup stays text. */
export function htmlToText(html: string): string {
  return decode(
    html
      .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, "")
      .replace(/<li\b[^>]*>/gi, "\n- ")
      .replace(/<br\s*\/?>|<\/(p|div|h\d|ul|ol|tr)>/gi, "\n\n")
      .replace(/<[^>]*>/g, "")
  )
    .split(/\n{2,}/)
    .map((p) => p.replace(/[ \t\r\u00a0]+/g, " ").trim())
    .filter(Boolean)
    .join("\n\n");
}

const key = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");

/** Spellings on the old site, as `key()` sees them, and the name to use. */
const AREA_ALIASES: Record<string, string> = {
  hitechcity: "HITEC City",
  hiteccity: "HITEC City",
  jubileehills: "Jubilee Hills",
  jubilihills: "Jubilee Hills",
  jublihills: "Jubilee Hills",
  jubileeextenstionhills: "Jubilee Hills",
  shankarpalli: "Shankarpally",
  shameerpet: "Shamirpet",
  wispwervally: "",
};
/** Areas named in titles, in case the old site's own list lacks them. */
const EXTRA_AREAS = [
  "Kokapet", "Financial District", "Gachibowli", "Madhapur", "Jubilee Hills", "Banjara Hills", "Narsingi", "Tellapur",
  "Kondapur", "Mokila", "Shankarpally", "Manikonda", "Miyapur", "Kukatpally", "Nallagandla", "Nanakramguda", "Shamshabad",
  "Shaikpet", "Kismatpur", "Secunderabad", "Bachupally", "Alkapur",
];
const NOT_AN_AREA = new Set(["", "hyderabad"]);

function canonicalArea(name: string): string | null {
  const k = key(name);
  if (NOT_AN_AREA.has(k)) return null;
  return AREA_ALIASES[k] ?? decode(name).trim();
}

/** The area named first in the text wins; "Narsingi, Gachibowli" is in Narsingi. */
function findArea(text: string, areas: string[]): string | null {
  const hay = key(text);
  let best: { at: number; length: number; name: string } | null = null;
  const candidates = [...Object.keys(AREA_ALIASES), ...[...areas, ...EXTRA_AREAS].map(key)];
  const names = new Map([...areas, ...EXTRA_AREAS].map((a) => [key(a), a]));
  for (const c of candidates) {
    // Very short names such as "Uppal" are fine, but "ECIL" inside another word is not
    if (c.length < 5) continue;
    const at = hay.indexOf(c);
    if (at < 0 || (best && (at > best.at || (at === best.at && c.length <= best.length)))) continue;
    const name = canonicalArea(names.get(c) ?? c);
    if (name) best = { at, length: c.length, name };
  }
  return best?.name ?? null;
}

const TYPE_LABEL: Record<PropertyType, string> = {
  APARTMENT: "apartment",
  PLOT: "open plot",
  VILLA: "villa",
  GATED_COMMUNITY: "home",
  INDEPENDENT_HOUSE: "independent house",
  COMMERCIAL: "commercial space",
};

function mapType(terms: string[], title: string): PropertyType | null {
  const t = terms.join(" ").toLowerCase();
  if (/plot/.test(t)) return "PLOT";
  if (/villa/.test(t)) return "VILLA";
  if (/independent/.test(t)) return "INDEPENDENT_HOUSE";
  if (/office|retail|commercial/.test(t)) return "COMMERCIAL";
  // "Gated Community" says nothing about the building, so the title decides
  if (/open (plot|land)|land for sale/i.test(title)) return "PLOT";
  if (/villa/i.test(title)) return "VILLA";
  if (/independent house/i.test(title)) return "INDEPENDENT_HOUSE";
  if (/apartment|gated community/.test(t)) return "APARTMENT";
  return null;
}

function mapFacing(text: string): MappedListing["facing"] {
  // "EAST / WEST" describes several units, not one
  const m = /^\s*(north|south|east|west)(?:[\s-]*(east|west))?\s*$/i.exec(text);
  if (!m) return null;
  const [first, second] = [m[1]!.toUpperCase(), m[2]?.toUpperCase()];
  if (!second) return first as MappedListing["facing"];
  return first === "NORTH" || first === "SOUTH" ? (`${first}_${second}` as MappedListing["facing"]) : null;
}

const AMENITY_NAMES: Record<string, string> = {
  xsecurity: "24x7 Security",
  childrensplayarea: "Children's Play Area",
  cricketnetpraltice: "Cricket Net Practice",
  liftavailable: "Lift",
  servantquarter: "Servant Quarters",
};

const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;
/** Outside this band a sale price per square foot in Hyderabad is almost certainly a typing mistake. */
const SQFT_RATE = { low: 1_000, high: 50_000 };

/** Coordinates that the old theme filled in by default show up on several unrelated listings. */
export function findPlaceholderPins(all: WpProperty[]): Set<string> {
  const uses = new Map<string, Set<string>>();
  for (const p of all) {
    const pin = readPin(p);
    if (pin) uses.set(pin.id, (uses.get(pin.id) ?? new Set()).add(String(p.property_meta.REAL_HOMES_property_address)));
  }
  return new Set([...uses].filter(([, addresses]) => addresses.size >= 3).map(([id]) => id));
}

function readPin(p: WpProperty) {
  const loc = p.property_meta.REAL_HOMES_property_location as { latitude?: string; longitude?: string } | undefined;
  const [lat, lng] = [Number(loc?.latitude), Number(loc?.longitude)];
  return lat && lng ? { lat, lng, id: `${lat},${lng}` } : null;
}

/**
 * Turns one old property into a draft. Nothing is guessed: a value that looks wrong is left out, or kept and
 * described in `notes`, so a person can settle it before publishing. Returns a reason instead when it is not a property.
 */
export function mapWpProperty(
  p: WpProperty,
  terms: WpTerms,
  placeholderPins: Set<string> = new Set()
): { listing: MappedListing } | { skipped: string } {
  const meta = (k: string) => {
    const v = p.property_meta[`REAL_HOMES_property_${k}`];
    return typeof v === "string" || typeof v === "number" ? String(v).trim() : "";
  };
  const names = (ids?: number[]) => (ids ?? []).map((id) => terms.names.get(id)).filter((n): n is string => Boolean(n)).map(decode);
  const rawTitle = decode(p.title.rendered).replace(/\s+/g, " ").trim();
  const rawAddress = decode(meta("address"));
  const foreign = /\bUSA\b|\bMiami\b/.test(rawAddress);
  if (foreign && /synergize|Proactively|leading-edge|niche markets/i.test(p.content.rendered)) {
    return { skipped: "Sample property that came with the old website's theme" };
  }

  const notes: string[] = [
    `Imported from the old website, where it was last changed on ${p.modified.slice(0, 10)}. Confirm the price and that it is still available.`,
    `Original title: ${rawTitle}`,
  ];

  // Type, purpose and area
  const mappedType = mapType(names(p["property-types"]), rawTitle);
  if (!mappedType) notes.push("The property type is not recorded. It is set to Apartment for now.");
  const propertyType = mappedType ?? "APARTMENT";
  const purpose = /rent/i.test(names(p["property-statuses"]).join(" ")) ? "RENT" : "SALE";
  const sizeText = meta("size");
  const size = Number(sizeText.replace(/,/g, ""));
  const unitText = meta("size_postfix");
  const knownUnit = /sq\s*\.?\s*y/i.test(unitText) ? "SQYD" : /s\s*q?\s*f\s*t/i.test(unitText) ? "SQFT" : null;
  const areaUnit: AreaUnit = knownUnit ?? "SQFT";
  let areaValue: number | null = Number.isFinite(size) && size > 0 ? size : null;
  if (areaValue && (areaToSqft(areaValue, areaUnit) ?? 0) < 150) {
    notes.push(`The size was entered as "${sizeText} ${unitText}", which is too small to be right. Enter the real size.`);
    areaValue = null;
  } else if (areaValue && !knownUnit) {
    notes.push(`The size was entered as "${sizeText} ${unitText}" with no unit. It is treated as square feet; check it.`);
  } else if (!areaValue) {
    notes.push("No size was recorded.");
  }

  // Price
  const details = p.property_meta.REAL_HOMES_additional_details_list;
  const rateRow = (Array.isArray(details) ? (details as unknown[]) : []).find(
    (d): d is [string, string] => Array.isArray(d) && /per\s*sq/i.test(String(d[0])) && Number(d[1]) > 0
  );
  const amount = Number(meta("price").replace(/,/g, ""));
  let rupees: number | null = Number.isFinite(amount) && amount > 0 ? amount : null;
  let priceUnit: PriceUnit = purpose === "RENT" ? "PER_MONTH" : "TOTAL";
  if (!rupees && !rateRow) notes.push("No price was recorded.");
  if (rateRow && propertyType === "PLOT" && purpose === "SALE") {
    const rate = Number(rateRow[1]);
    priceUnit = "PER_SQYD";
    if (rupees !== rate) {
      notes.push(`The price field said ${rupees ? inr(rupees) : "nothing"}, but the details said ${inr(rate)} per sq yd. The rate per sq yd is used; check it.`);
    }
    rupees = rate;
  } else if (rupees && purpose === "SALE") {
    const sqft = areaToSqft(areaValue, areaUnit);
    const rate = sqft ? rupees / sqft : null;
    if (rate !== null && rate < SQFT_RATE.low) {
      notes.push(`The price was entered as ${inr(rupees)}, only ${inr(Math.round(rate))} per sq ft. It is left out because it cannot be right.`);
      rupees = null;
    } else if (rate !== null && rate > SQFT_RATE.high) {
      notes.push(`The price works out at ${inr(Math.round(rate))} per sq ft, which is unusually high. Check the price and the size.`);
    }
    // Titles such as "@ 62 / 82 LAKHS" advertise a price; one of its figures should match. Rates are not whole prices.
    const quoted = /@\s*(.+)$/.exec(rawTitle)?.[1] ?? "";
    const { min, max } = /per\s*s|\/\s*sq/i.test(quoted) ? {} : parseBudgetRange(quoted.replace(/\*/g, "").replace(/lacks/gi, "lakhs"));
    const close = (paise?: number) => paise !== undefined && rupees !== null && Math.abs(paise / 100 - rupees) / rupees < 0.02;
    if (rupees && min && !close(min) && !close(max)) {
      notes.push(`The price field said ${inr(rupees)}, but the title advertises ${inr(min / 100)}. Check which is right.`);
    }
  }
  if (purpose === "SALE" && /month/i.test(meta("price_postfix"))) notes.push('It is for sale, but the price was marked "per month".');

  // Rooms and facing
  const rooms = (k: string) => {
    const n = Number(meta(k));
    return meta(k) !== "" && Number.isInteger(n) && n >= 0 && n <= 50 ? n : null;
  };
  const bedrooms = rooms("bedrooms");
  const bhk = [...rawTitle.matchAll(/(\d)\s*BHK/gi)].map((m) => Number(m[1]));
  if (bhk.length && bedrooms !== null && !bhk.includes(bedrooms)) {
    notes.push(`The title says ${bhk.join(" and ")} BHK, but ${bedrooms} bedrooms were recorded.`);
  }
  const facingMeta = p.property_meta.inspiry_facing;
  // The old site had no working facing field, so staff typed it into the property ID
  const facing = mapFacing(Array.isArray(facingMeta) ? facingMeta.join(" ") : "") ?? mapFacing(meta("id"));

  // Location
  const cities = names(p["property-cities"]).map(canonicalArea).filter((c): c is string => Boolean(c));
  const titleArea = findArea(rawTitle, terms.areas);
  const locationName = cities[0] ?? titleArea ?? (foreign ? null : findArea(rawAddress, terms.areas));
  if (!locationName) notes.push("No area could be identified.");
  if (cities.length && titleArea && !cities.includes(titleArea)) {
    notes.push(`The title mentions ${titleArea}, but it was filed under ${cities.join(" and ")}. Check the area.`);
  }
  if (foreign) notes.push("The address on the old website was a sample address in the USA. It is left out.");
  const pin = readPin(p);
  const inHyderabad = pin && pin.lat > 17 && pin.lat < 17.9 && pin.lng > 78 && pin.lng < 78.9;
  const usablePin = inHyderabad && !placeholderPins.has(pin.id) ? pin : null;
  if (pin && !usablePin) {
    notes.push(inHyderabad ? "The map pin was the old website's default. It is left out." : "The map pin was outside Hyderabad. It is left out.");
  }

  // Text
  let description = htmlToText(p.content.rendered);
  if (/popup__props/.test(p.content.rendered)) {
    description = "";
    notes.push("The description was copied from another property website. It is left out; write a new one.");
  } else if (description.length < 20) {
    notes.push("There is no usable description.");
  }
  const bhkText = bedrooms && propertyType !== "PLOT" && propertyType !== "COMMERCIAL" ? `${bedrooms} BHK ` : "";
  const label = `${bhkText}${TYPE_LABEL[propertyType]}`;

  return {
    listing: {
      legacyWpId: p.id,
      slug: p.slug.toLowerCase().replace(/%[0-9a-f]{2}/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 160) || `property-${p.id}`,
      referenceId: `THP-${p.id}`,
      title: `${label[0]!.toUpperCase()}${label.slice(1)} ${purpose === "RENT" ? "for rent " : ""}in ${locationName ?? "Hyderabad"}`,
      description,
      purpose,
      propertyType,
      locationName,
      address: foreign || key(rawAddress).length < 4 || key(rawAddress) === "hyderabad" ? null : rawAddress,
      latitude: usablePin?.lat ?? null,
      longitude: usablePin?.lng ?? null,
      pricePaise: rupees ? Math.round(rupees * 100) : null,
      priceUnit,
      areaValue,
      areaUnit,
      bedrooms,
      bathrooms: rooms("bathrooms"),
      facing,
      amenities: names(p["property-features"]).map((n) => AMENITY_NAMES[key(n)] ?? n),
      notes,
    },
  };
}

/** Points out listings that were entered twice. */
export function noteDuplicates(all: MappedListing[], rawTitles: Map<number, string>): void {
  const seen = new Map<string, MappedListing>();
  for (const l of all) {
    const k = key(rawTitles.get(l.legacyWpId) ?? "") + (l.pricePaise ?? "");
    const twin = seen.get(k);
    if (twin) {
      l.notes.push(`Looks like the same property as ${twin.referenceId}.`);
      twin.notes.push(`Looks like the same property as ${l.referenceId}.`);
    } else seen.set(k, l);
  }
}

/** Largest first, without repeats, featured photo at the front. */
export function imageUrls(p: WpProperty, featuredUrl?: string): string[] {
  const gallery = (p.property_meta.REAL_HOMES_property_images as Array<{ full_url?: string; url?: string }> | undefined) ?? [];
  return [...new Set([featuredUrl, ...gallery.map((i) => i.full_url ?? i.url)].filter((u): u is string => Boolean(u)))];
}

/** The copy, about 768 pixels wide, that the old website already keeps of each photo. */
export function smallImageUrls(p: WpProperty): Map<string, string> {
  const gallery = (p.property_meta.REAL_HOMES_property_images as Array<{ full_url?: string; url?: string; sizes?: Record<string, { url?: string }> }> | undefined) ?? [];
  return new Map(gallery.flatMap((i) => {
    const full = i.full_url ?? i.url;
    const small = i.sizes?.medium_large?.url;
    return full && small ? [[full, small] as [string, string]] : [];
  }));
}
