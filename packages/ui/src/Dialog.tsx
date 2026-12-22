import React, { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { cn } from "./utils.js";

export interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  maxWidthClass?: string;
}

export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  maxWidthClass = "max-w-lg",
}: DialogProps) {
  const panel = useRef<HTMLDivElement>(null);
  // Move focus into the dialog, and back to where it was afterwards
  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    return () => before?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key !== "Tab" || !panel.current) return;
      const items = [...panel.current.querySelectorAll<HTMLElement>("a[href],button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled)")];
      const [first, last] = [items[0], items.at(-1)];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === panel.current)) {
        e.preventDefault();
        last?.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A302C]/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tara-dialog-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panel}
        tabIndex={-1}
        className={cn(
          "max-h-[calc(100dvh-2rem)] w-full overflow-y-auto rounded-[14px] border border-[#D5DDD9] bg-white p-4 outline-none sm:p-6",
          maxWidthClass
        )}
        style={{ boxShadow: "var(--tara-shadow-popover)" }}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#D5DDD9] pb-4">
          <div>
            <h2
              id="tara-dialog-title"
              className="font-display text-[22px] font-semibold leading-7 text-[#0A302C]"
            >
              {title}
            </h2>
            {description && (
              <p className="mt-1 text-[14px] text-[#52635F]">{description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="flex h-11 w-11 items-center justify-center rounded-[8px] text-[#52635F] hover:bg-[#F6F7F4] hover:text-[#0A302C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B8863B]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="mt-5">{children}</div>
      </div>
    </div>
  );
}
