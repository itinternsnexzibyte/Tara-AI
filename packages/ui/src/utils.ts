import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// Teach the class merger about our two custom corner sizes
const twMerge = extendTailwindMerge({ extend: { theme: { radius: ["control", "card"] } } });

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/** The same values as src/styles/tokens.css, for code that needs a hex. tokens.test.ts keeps them in step. */
export const TARA_TOKENS = {
  colors: {
    burgundy: "#421522",
    "burgundy-soft": "#5C2333",
    gold: "#C6A36A",
    "gold-dark": "#7D5C2A",
    ivory: "#F8F5EF",
    beige: "#EDE6DC",
    line: "#DCD2C4",
    ink: "#252525",
    muted: "#5F5852",
    night: "#2A0D15",
    focus: "#9A7536",
    danger: "#B23A32",
  },
  spacing: [4, 8, 12, 16, 24, 32, 48, 72] as const,
  radius: { control: 2, card: 3 },
} as const;
