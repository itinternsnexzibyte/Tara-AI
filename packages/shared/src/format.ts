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
export function calculateLeadScore(input: {
  budgetFit?: boolean;
  locationAndTypeMatch?: boolean;
  buyingWithin3Months?: boolean;
  visitRequested?: boolean;
}): ScoreBreakdown {
  const budgetFit = input.budgetFit ? 30 : 0;
  const locationAndType = input.locationAndTypeMatch ? 20 : 0;
  const timeline = input.buyingWithin3Months ? 30 : 0;
  const visitInterest = input.visitRequested ? 20 : 0;
  const total = budgetFit + locationAndType + timeline + visitInterest;

  const reasons: string[] = [];
  if (budgetFit) reasons.push("Budget fits available inventory (+30)");
  if (locationAndType) reasons.push("Location and property type matched (+20)");
  if (timeline) reasons.push("Purchase timeline within 3 months (+30)");
  if (visitInterest) reasons.push("Requested or open to site visit (+20)");
  if (reasons.length === 0) reasons.push("Initial enquiry — awaiting qualification");

  const temperature = total >= 70 ? "Hot" : total >= 40 ? "Warm" : "Cold";
  return { total, temperature, budgetFit, locationAndType, timeline, visitInterest, reasons };
}
