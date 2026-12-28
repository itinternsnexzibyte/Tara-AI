import React, { useEffect, useRef } from "react";
import type { Builder } from "@tara/shared";
import { BuilderTile } from "./BuilderTile.js";

const PIXELS_PER_SECOND = 34;

export interface BuilderCount {
  builder: Builder;
  count: number;
}

/**
 * A row of logos that drifts sideways without end. It is an ordinary scrolling row that a script moves, so it can
 * also be swiped, and the keyboard brings each logo into view. It rests while somebody points at it or uses it.
 */
export function LogoRow({ items, playing, reverse }: { items: BuilderCount[]; playing: boolean; reverse?: boolean }) {
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = row.current;
    if (!el || !playing) return;
    let frame = 0;
    let last = 0;
    let at = el.scrollLeft;
    let held = el.matches(":hover");
    const step = (now: number) => {
      const span = (el.children[1] as HTMLElement).offsetLeft - (el.children[0] as HTMLElement).offsetLeft;
      const passed = Math.min(now - last, 100);
      last = now;
      // Somebody swiped, or the keyboard moved it: carry on from there
      if (Math.abs(el.scrollLeft - at) > 2) at = el.scrollLeft;
      if (!held && !el.contains(document.activeElement)) {
        at = (at + ((reverse ? -1 : 1) * PIXELS_PER_SECOND * passed) / 1000 + span) % span;
        el.scrollLeft = at;
      }
      frame = requestAnimationFrame(step);
    };
    const hold = () => void (held = true);
    const release = () => void (held = false);
    const seen = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (!entry?.isIntersecting) return;
      last = performance.now();
      frame = requestAnimationFrame(step);
    });
    seen.observe(el);
    const holds = ["pointerenter", "pointerdown"];
    const releases = ["pointerleave", "pointercancel"];
    holds.forEach((e) => el.addEventListener(e, hold));
    releases.forEach((e) => el.addEventListener(e, release));
    return () => {
      seen.disconnect();
      cancelAnimationFrame(frame);
      holds.forEach((e) => el.removeEventListener(e, hold));
      releases.forEach((e) => el.removeEventListener(e, release));
    };
  }, [playing, reverse, items.length]);

  return (
    <div ref={row} className="relative flex gap-4 overflow-x-auto py-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {[false, true].map((copy) => (
        <ul key={String(copy)} aria-hidden={copy || undefined} className="flex shrink-0 gap-4">
          {items.map(({ builder, count }) => (
            <li key={builder.slug} className="flex w-[180px] shrink-0 sm:w-[224px]">
              <BuilderTile builder={builder} count={count} copy={copy} className="w-full" />
            </li>
          ))}
        </ul>
      ))}
    </div>
  );
}
