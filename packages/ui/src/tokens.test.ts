import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { cn, TARA_TOKENS } from "./utils.js";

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

const c = TARA_TOKENS.colors;

describe("brand palette", () => {
  it("has the same values in the stylesheet and in code", () => {
    const css = fs.readFileSync(new URL("./styles/tokens.css", import.meta.url), "utf8");
    for (const [name, hex] of Object.entries(c)) expect(css).toContain(`--color-${name}: ${hex};`);
  });

  it("uses the agreed brand colours", () => {
    expect([c.burgundy, c.gold, c.ivory, c.beige, c.ink]).toEqual(["#421522", "#C6A36A", "#F8F5EF", "#EDE6DC", "#252525"]);
  });

  it("keeps text readable (WCAG AA, 4.5:1)", () => {
    const pairs: Array<[string, string]> = [
      [c.ink, c.ivory], [c.ink, c.beige], [c.ink, c.gold], [c.muted, c.ivory], [c.muted, c.beige], [c.burgundy, c.ivory],
      [c["gold-dark"], "#FFFFFF"], [c["gold-dark"], c.ivory], [c.gold, c.burgundy], [c.gold, c.night], ["#FFFFFF", c.burgundy],
      ["#FFFFFF", c["burgundy-soft"]], [c.beige, c.night], ["#FFFFFF", c.danger],
    ];
    for (const [a, b] of pairs) expect(contrastRatio(a, b), `${a} on ${b}`).toBeGreaterThanOrEqual(4.5);
  });

  it("keeps the focus ring visible on light and dark (3:1)", () => {
    for (const bg of ["#FFFFFF", c.ivory, c.burgundy, c.night]) expect(contrastRatio(c.focus, bg), bg).toBeGreaterThanOrEqual(3);
  });

  it("lets a later corner size replace an earlier one", () => {
    expect(cn("rounded-control", "rounded-card")).toBe("rounded-card");
  });
});
