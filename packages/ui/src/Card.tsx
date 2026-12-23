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
        "rounded-card border border-line bg-white",
        padMap[padding],
        className
      )}
      {...props}
    />
  );
}

export type BadgeTone = "neutral" | "teal" | "brass" | "hot" | "warm" | "cold" | "danger";

const toneMap: Record<BadgeTone, string> = {
  neutral: "bg-beige text-ink border-line",
  teal: "bg-rose text-burgundy border-rose-line",
  brass: "bg-night text-beige border-night-line",
  hot: "bg-danger-soft text-danger-dark border-danger-line",
  warm: "bg-ivory text-muted border-line",
  cold: "bg-rose text-burgundy border-rose-line",
  danger: "bg-danger text-white border-danger",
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
