import React from "react";
import { cn } from "@tara/ui";

/** Roofline and four-pane window, carried over from the company's original logo. */
export function BrandSymbol({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 40" fill="none" aria-hidden="true" className={cn("h-9 w-auto text-gold", className)}>
      <path d="M2 21 30 3l16 14" stroke="currentColor" strokeWidth="2.5" />
      <path d="M13 21h7v7h-7zM22.5 21h7v7h-7zM13 30.5h7v7h-7zM22.5 30.5h7v7h-7z" fill="currentColor" />
    </svg>
  );
}

/** Takes its text colour from the parent, so it works on photographs, ivory and burgundy. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-3", className)}>
      <BrandSymbol />
      <span className="flex flex-col whitespace-nowrap text-left leading-none">
        <span className="font-sans text-[11px] font-medium tracking-normal">The</span>{" "}
        <span className="font-display text-[23px] font-semibold leading-[22px]">Hyderabad Properties</span>
      </span>
    </span>
  );
}
