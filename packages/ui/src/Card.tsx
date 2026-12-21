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
        "rounded-[14px] border border-[#D0D1DB] bg-white",
        padMap[padding],
        className
      )}
      {...props}
    />
  );
}

export type BadgeTone = "neutral" | "teal" | "brass" | "hot" | "warm" | "cold" | "danger";

const toneMap: Record<BadgeTone, string> = {
  neutral: "bg-[#E6E6E6] text-[#101014] border-[#D0D1DB]",
  teal: "bg-[#EBF0FF] text-[#2848B8] border-[#C5D4FA]",
  brass: "bg-[#101014] text-[#E6E6E6] border-[#3D3D47]",
  hot: "bg-[#FDECEC] text-[#A82C2C] border-[#F5C2C2]",
  warm: "bg-[#F3F4F6] text-[#3D3D47] border-[#D0D1DB]",
  cold: "bg-[#EBF0FF] text-[#2848B8] border-[#C5D4FA]",
  danger: "bg-[#C93B3B] text-white border-[#C93B3B]",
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
