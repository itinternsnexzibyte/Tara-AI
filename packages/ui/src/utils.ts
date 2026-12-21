import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export const TARA_TOKENS = {
  colors: {
    ink: "#17211F",
    inkMuted: "#52635F",
    teal700: "#0F4C45",
    teal900: "#0A302C",
    brass500: "#B8863B",
    paper: "#F6F7F4",
    surface: "#FFFFFF",
    sage100: "#DDE8E2",
    line: "#D5DDD9",
    danger: "#B23A32",
  },
  spacing: [4, 8, 12, 16, 24, 32, 48, 72] as const,
  radius: {
    control: 8,
    card: 14,
    chip: 9999,
  },
} as const;
