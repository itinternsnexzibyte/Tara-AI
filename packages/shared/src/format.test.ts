import { describe, expect, it } from "vitest";
import {
  calculateLeadScore,
  formatPriceInr,
  lakhsToPaise,
  maskPhone,
  normalizePhoneE164,
} from "./format.js";

describe("shared utilities", () => {
  it("formats Indian lakh and crore prices from paise", () => {
    expect(formatPriceInr(lakhsToPaise(68))).toBe("₹68 lakh");
    expect(formatPriceInr(lakhsToPaise(68), true)).toBe("₹68 L");
    expect(formatPriceInr(lakhsToPaise(140))).toBe("₹1.4 crore");
    expect(formatPriceInr(lakhsToPaise(140), true)).toBe("₹1.4 Cr");
  });

  it("normalizes Indian phone numbers to E.164 and masks logs", () => {
    expect(normalizePhoneE164("98765 43210")).toBe("+919876543210");
    expect(normalizePhoneE164("+91-98765-43210")).toBe("+919876543210");
    expect(maskPhone("+919876543210")).toBe("+919****10");
  });

  it("computes transparent lead scores matching spec", () => {
    const hot = calculateLeadScore({
      budgetFit: true,
      locationAndTypeMatch: true,
      buyingWithin3Months: true,
      visitRequested: false,
    });
    expect(hot.total).toBe(80);
    expect(hot.temperature).toBe("Hot");

    const warm = calculateLeadScore({
      budgetFit: true,
      locationAndTypeMatch: true,
    });
    expect(warm.total).toBe(50);
    expect(warm.temperature).toBe("Warm");

    const cold = calculateLeadScore({ locationAndTypeMatch: true });
    expect(cold.total).toBe(20);
    expect(cold.temperature).toBe("Cold");
  });
});
