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

describe("Tara UI design tokens & WCAG 2.2 AA contrast", () => {
  it("matches exact spec palette hex codes", () => {
    expect(TARA_TOKENS.colors.ink).toBe("#17211F");
    expect(TARA_TOKENS.colors.teal700).toBe("#0F4C45");
    expect(TARA_TOKENS.colors.teal900).toBe("#0A302C");
    expect(TARA_TOKENS.colors.brass500).toBe("#B8863B");
    expect(TARA_TOKENS.colors.paper).toBe("#F6F7F4");
    expect(TARA_TOKENS.colors.sage100).toBe("#DDE8E2");
    expect(TARA_TOKENS.colors.line).toBe("#D5DDD9");
    expect(TARA_TOKENS.colors.danger).toBe("#B23A32");
  });

  it("passes WCAG 2.2 AA contrast (>= 4.5:1) for primary text and buttons", () => {
    expect(contrastRatio(TARA_TOKENS.colors.ink, TARA_TOKENS.colors.paper)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio("#FFFFFF", TARA_TOKENS.colors.teal700)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio("#FFFFFF", TARA_TOKENS.colors.teal900)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio("#FFFFFF", TARA_TOKENS.colors.danger)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(TARA_TOKENS.colors.ink, TARA_TOKENS.colors.brass500)).toBeGreaterThanOrEqual(4.5);
  });
});
