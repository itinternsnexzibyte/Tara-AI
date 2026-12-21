import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/**
 * Minimalist SaaS / Dark-Mode Ready palette tokens:
 * - Shadow dark: #101014
 * - Slate gray:  #3D3D47
 * - Neutrals:    #D0D1DB & #E6E6E6
 * - Primary CTA: #4169E1 (Royal Blue)
 */
export const TARA_TOKENS = {
  colors: {
    shadowDark: "#101014",
    slateGray: "#3D3D47",
    neutral200: "#D0D1DB",
    neutral100: "#E6E6E6",
    royalBlue: "#4169E1",
    royalBlueDark: "#3157CA",
    paper: "#F4F5F7",
    surface: "#FFFFFF",
    danger: "#C93B3B",
  },
  spacing: [4, 8, 12, 16, 24, 32, 48, 72] as const,
  radius: {
    control: 8,
    card: 14,
    chip: 9999,
  },
} as const;
