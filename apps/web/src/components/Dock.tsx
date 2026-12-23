import React, { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { MAX_COMPARE } from "@tara/shared";
import { cn } from "@tara/ui";
import { useSaved } from "../context/SavedContext.js";

/** A bar fixed to the bottom of the screen. Tara's button and the end of the page move up to make room. */
export function Dock({ children, className, label }: { children: React.ReactNode; className?: string; label: string }) {
  const ref = React.useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const root = document.documentElement.style;
    // Reads zero while a breakpoint hides the bar
    const watch = new ResizeObserver(() => root.setProperty("--dock", `${el.offsetHeight}px`));
    watch.observe(el);
    return () => {
      watch.disconnect();
      root.removeProperty("--dock");
    };
  }, []);
  return (
    <section ref={ref} aria-label={label} className={cn("fixed inset-x-0 bottom-0 z-30 border-t border-line bg-ivory text-ink", className)} style={{ boxShadow: "var(--tara-shadow-popover)" }}>
      {children}
    </section>
  );
}

/** What has been picked for comparison, on every page where that is useful. */
export function CompareDock() {
  const { compare, clearCompare, notice } = useSaved();
  const { pathname } = useLocation();
  const elsewhere = pathname.startsWith("/compare") || /^\/properties\/./.test(pathname);
  return (
    <>
      <p role="status" className={cn("fixed inset-x-4 bottom-[calc(var(--dock,0px)+5.5rem)] z-50 mx-auto w-fit max-w-md bg-night px-4 py-3 text-[14px] text-white", !notice && "sr-only")}>
        {notice}
      </p>
      {compare.length > 0 && !elsewhere && (
        <Dock label="Comparison">
          <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-4 py-3 text-[15px] sm:px-8">
            <p>
              <strong>{compare.length}</strong> of {MAX_COMPARE} <span className="hidden sm:inline">properties chosen to compare</span>
              <span className="sm:hidden">to compare</span>
            </p>
            <div className="flex items-center gap-2">
              <button type="button" onClick={clearCompare} className="h-11 px-3 text-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus">
                Clear
              </button>
              <Link to="/compare" className="inline-flex h-11 items-center bg-burgundy px-5 font-semibold text-white hover:bg-burgundy-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2">
                Compare
              </Link>
            </div>
          </div>
        </Dock>
      )}
    </>
  );
}
