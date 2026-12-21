import { describe, expect, it } from "vitest";
import { TARA_TOKENS } from "./utils.js";

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const [rs, gs, bs] = [r, g, b].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  }) as [number, number, number];
  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
}

function contrastRatio(hex1: string, hex2: string): number {
  const l1 = relativeLuminance(hexToRgb(hex1));
  const l2 = relativeLuminance(hexToRgb(hex2));
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

describe("Tara UI Minimalist SaaS palette & WCAG 2.2 AA contrast", () => {
  it("matches Minimalist SaaS / Dark-Mode Ready hex tokens", () => {
    expect(TARA_TOKENS.colors.shadowDark).toBe("#101014");
    expect(TARA_TOKENS.colors.slateGray).toBe("#3D3D47");
    expect(TARA_TOKENS.colors.neutral200).toBe("#D0D1DB");
    expect(TARA_TOKENS.colors.neutral100).toBe("#E6E6E6");
    expect(TARA_TOKENS.colors.royalBlue).toBe("#4169E1");
  });

  it("passes WCAG 2.2 AA contrast (>= 4.5:1) across dark & light surfaces", () => {
    expect(contrastRatio("#FFFFFF", TARA_TOKENS.colors.shadowDark)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(TARA_TOKENS.colors.neutral100, TARA_TOKENS.colors.shadowDark)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(TARA_TOKENS.colors.shadowDark, TARA_TOKENS.colors.neutral100)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio("#FFFFFF", TARA_TOKENS.colors.royalBlue)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio("#FFFFFF", TARA_TOKENS.colors.slateGray)).toBeGreaterThanOrEqual(4.5);
  });
});
