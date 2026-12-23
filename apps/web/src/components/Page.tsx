import React from "react";
import { cn } from "@tara/ui";

/** The look shared by the site's text pages. */
export const wrap = "mx-auto max-w-[1440px] px-4 sm:px-8";
export const h1 = "text-balance font-display text-[42px] font-medium leading-[46px] tracking-[-0.015em] sm:text-[60px] sm:leading-[62px]";
export const h2 = "text-balance font-display text-[34px] font-medium leading-[38px] tracking-[-0.01em] sm:text-[44px] sm:leading-[48px]";
export const ring = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2";
export const textLink = cn("font-semibold text-burgundy underline underline-offset-4", ring);
export const mainButton = cn("inline-flex min-h-[52px] items-center justify-center gap-2 bg-burgundy px-6 text-center text-[15px] font-semibold text-white transition-colors hover:bg-burgundy-soft", ring);
export const lineButton = cn("inline-flex min-h-[52px] items-center justify-center gap-2 border border-burgundy px-6 text-center text-[15px] font-semibold text-burgundy transition-colors hover:bg-beige", ring);
