import { getLeadTemperature } from "./constants.js";

/**
 * Format price stored in integer paise into Indian lakh / crore display.
 * 1 rupee = 100 paise
 * 1 lakh  = 100,000 rupees = 10,000,000 paise
 * 1 crore = 10,000,000 rupees = 1,000,000,000 paise
 */
export function formatPriceInr(paise: number | bigint, compact = false): string {
  const rupees = Number(paise) / 100;
  if (!Number.isFinite(rupees) || rupees <= 0) return "Price on request";

  if (rupees >= 10_000_000) {
    const cr = rupees / 10_000_000;
    const formatted = Number.isInteger(cr) ? cr.toString() : cr.toFixed(2).replace(/\.?0+$/, "");
    return compact ? `₹${formatted} Cr` : `₹${formatted} crore`;
  }
  if (rupees >= 100_000) {
    const lakh = rupees / 100_000;
    const formatted = Number.isInteger(lakh) ? lakh.toString() : lakh.toFixed(1).replace(/\.0$/, "");
    return compact ? `₹${formatted} L` : `₹${formatted} lakh`;
  }
  return `₹${Math.round(rupees).toLocaleString("en-IN")}`;
}

/** "₹68 lakh+", or "Price on request" when no price is recorded. */
export function formatPriceFrom(paise: number, compact = false): string {
  return paise > 0 ? `${formatPriceInr(paise, compact)}+` : formatPriceInr(0);
}

export function formatPriceRange(min: number, max: number, separator = " to "): string {
  return min > 0 && max > min ? `${formatPriceInr(min)}${separator}${formatPriceInr(max)}` : formatPriceInr(min);
}

/** "1,150 to 1,680 sq ft", or nothing when no sizes are recorded. */
export function formatAreaRange(min: number, max: number): string {
  return min > 0 ? `${min.toLocaleString("en-IN")} to ${max.toLocaleString("en-IN")} sq ft` : "";
}

export function lakhsToPaise(lakhs: number): number {
  return Math.round(lakhs * 100_000 * 100);
}

/**
 * Normalize Indian / international phone numbers to E.164 (+91XXXXXXXXXX by default).
 */
export function normalizePhoneE164(raw: string): string {
  const cleaned = raw.replace(/[\s\-().]/g, "");
  if (/^\+[1-9]\d{7,14}$/.test(cleaned)) {
    return cleaned;
  }
  const digits = cleaned.replace(/\D/g, "");
  if (digits.length === 10 && /^[6-9]\d{9}$/.test(digits)) {
    return `+91${digits}`;
  }
  if (digits.length === 12 && digits.startsWith("91")) {
    return `+${digits}`;
  }
  if (digits.length >= 8 && digits.length <= 15) {
    return `+${digits}`;
  }
  throw new Error("Invalid phone number format");
}

/**
 * Mask phone numbers for safe logging (Section 8 compliance).
 */
export function maskPhone(phone: string): string {
  if (!phone || phone.length < 6) return "***";
  return `${phone.slice(0, 4)}****${phone.slice(-2)}`;
}

/** Parse free text such as "₹60–80 lakh", "80L" or "1.2 crore" into paise bounds. */
export function parseBudgetRange(text?: string | null): { min?: number; max?: number } {
  if (!text) return {};
  const re = /(\d+(?:\.\d+)?)\s*(lakhs?|lacs?|l\b|crores?|cr\b|లక్ష\S*|కోట్\S*)?/gi;
  const found = [...text.replace(/,/g, "").matchAll(re)].slice(0, 2);
  if (found.length === 0 || !found.some((m) => m[2])) return {};
  const fallback = found.find((m) => m[2])![2]!;
  const values = found
    .map((m) => Number(m[1]) * (/^(cr|కోట్)/i.test(m[2] ?? fallback) ? 100 : 1))
    .filter((v) => v > 0)
    .map(lakhsToPaise)
    .sort((a, b) => a - b);
  if (values.length === 0) return {};
  if (values.length === 1) {
    return /under|below|up ?to|max|లోపు/i.test(text) ? { min: 0, max: values[0] } : { min: values[0], max: values[0] };
  }
  return { min: values[0], max: values[1] };
}

export function isBuyingWithin3Months(timeline?: string | null): boolean {
  const t = (timeline ?? "").toLowerCase();
  if (!t || /explor|not sure|next year|year/.test(t)) return false;
  if (/immediate|this month|asap|వెంటనే/.test(t)) return true;
  if (/\b(two|three|one) months?\b/.test(t)) return true;
  const nums = [...t.matchAll(/\d+/g)].map((m) => Number(m[0]));
  if (nums.length === 0) return false;
  if (/week|day/.test(t)) return true;
  return Math.max(...nums) <= 3 && /month|నెల/.test(t);
}

export interface ScoreWeights {
  budget: number;
  locationAndType: number;
  timeline: number;
  visit: number;
  engagement: number;
}
export const DEFAULT_SCORE_WEIGHTS: ScoreWeights = { budget: 30, locationAndType: 20, timeline: 30, visit: 20, engagement: 0 };

export interface ScoreBreakdown {
  total: number;
  temperature: "Hot" | "Warm" | "Cold";
  budgetFit: number;
  locationAndType: number;
  timeline: number;
  visitInterest: number;
  reasons: string[];
}

/**
 * Transparent, explainable lead scoring (Section 7):
 * - budget fit: 30
 * - location and type: 20
 * - buying within 3 months: 30
 * - visit request: 20
 * Hot: 70+, Warm: 40-69, Cold: <40
 */
export function calculateLeadScore(
  input: {
    budgetFit?: boolean;
    locationAndTypeMatch?: boolean;
    buyingWithin3Months?: boolean;
    visitRequested?: boolean;
    engaged?: boolean;
  },
  weights: ScoreWeights = DEFAULT_SCORE_WEIGHTS
): ScoreBreakdown {
  const budgetFit = input.budgetFit ? weights.budget : 0;
  const locationAndType = input.locationAndTypeMatch ? weights.locationAndType : 0;
  const timeline = input.buyingWithin3Months ? weights.timeline : 0;
  const visitInterest = input.visitRequested ? weights.visit : 0;
  const engagement = input.engaged ? weights.engagement : 0;
  const total = budgetFit + locationAndType + timeline + visitInterest + engagement;

  const reasons: string[] = [];
  if (budgetFit) reasons.push(`Budget fits available inventory (+${budgetFit})`);
  if (locationAndType) reasons.push(`Location and property type matched (+${locationAndType})`);
  if (timeline) reasons.push(`Purchase timeline within 3 months (+${timeline})`);
  if (visitInterest) reasons.push(`Requested or open to site visit (+${visitInterest})`);
  if (engagement) reasons.push(`Replied more than once (+${engagement})`);
  if (reasons.length === 0) reasons.push("Initial enquiry — awaiting qualification");

  const temperature = getLeadTemperature(total) as "Hot" | "Warm" | "Cold";
  return { total, temperature, budgetFit, locationAndType, timeline, visitInterest, reasons };
}
