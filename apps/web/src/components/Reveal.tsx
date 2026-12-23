import React, { useEffect, useRef } from "react";

/**
 * Lets a section rise into place the first time it is seen. The content is only ever hidden by this script,
 * so it stays visible if the script, or the browser feature it needs, is missing.
 */
export function Reveal({ children, className, delay = 0, as: Tag = "div" }: { children: React.ReactNode; className?: string; delay?: number; as?: "div" | "li" }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let first = true;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return;
        // The first answer tells where the section is, without making the browser stop to measure it
        const below = first && entry.boundingClientRect.top >= window.innerHeight;
        const waiting = !first && !entry.isIntersecting;
        first = false;
        if (below) el.classList.add("reveal-wait");
        if (below || waiting) return;
        el.classList.remove("reveal-wait");
        io.disconnect();
      },
      { rootMargin: "0px 0px -8% 0px" }
    );
    io.observe(el);
    return () => {
      io.disconnect();
      el.classList.remove("reveal-wait");
    };
  }, []);
  return (
    <Tag ref={ref as React.Ref<never>} className={`reveal ${className ?? ""}`} style={delay ? { transitionDelay: `${delay}ms` } : undefined}>
      {children}
    </Tag>
  );
}
