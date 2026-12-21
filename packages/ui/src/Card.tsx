import React from "react";
import { cn } from "./utils.js";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  padding?: "none" | "sm" | "md" | "lg";
}

const padMap = {
  none: "",
  sm: "p-4",
  md: "p-6",
  lg: "p-8",
};

export function Card({ className, padding = "md", ...props }: CardProps) {
  return (
    <div
      className={cn(
        "rounded-[14px] border border-[#D5DDD9] bg-white",
        padMap[padding],
        className
      )}
      {...props}
    />
  );
}

export type BadgeTone = "neutral" | "teal" | "brass" | "hot" | "warm" | "cold" | "danger";

const toneMap: Record<BadgeTone, string> = {
  neutral: "bg-[#F6F7F4] text-[#17211F] border-[#D5DDD9]",
  teal: "bg-[#DDE8E2] text-[#0A302C] border-[#C8DBD0]",
  brass: "bg-[#F7EFE2] text-[#7D571D] border-[#E8D4B0]",
  hot: "bg-[#FDECEA] text-[#9E2B25] border-[#F6C8C3]",
  warm: "bg-[#FDF4E3] text-[#8A5D19] border-[#EFE0BC]",
  cold: "bg-[#EAF0F6] text-[#2B4C6F] border-[#CAD9E8]",
  danger: "bg-[#B23A32] text-white border-[#B23A32]",
};

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
}

export function Badge({ className, tone = "neutral", ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[12px] font-semibold leading-4",
        toneMap[tone],
        className
      )}
      {...props}
    />
  );
}
