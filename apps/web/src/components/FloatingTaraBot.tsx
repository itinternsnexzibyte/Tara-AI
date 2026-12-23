import React, { lazy, Suspense, useEffect, useState } from "react";
import { X } from "lucide-react";
import { TaraLogo } from "@tara/ui";

const TaraChatPanel = lazy(() => import("./TaraChatPanel.js").then((m) => ({ default: m.TaraChatPanel })));

/**
 * Floating circular TARA AI bot anchored at the bottom-right of every public page.
 */
export function FloatingTaraBot({
  projectId,
  projectName,
}: {
  projectId?: string;
  projectName?: string;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener("tara:open-chat", onOpen);
    return () => window.removeEventListener("tara:open-chat", onOpen);
  }, []);

  return (
    <div className="fixed bottom-[calc(1.25rem+var(--dock,0px))] right-5 z-50 flex flex-col items-end gap-3">
      {open && (
        <div
          className="tara-fade-up w-[380px] max-w-[calc(100vw-2.5rem)] rounded-card shadow-[0_28px_70px_-16px_rgba(42,13,21,0.5)]"
          role="dialog"
          aria-label="TARA AI assistant chat"
        >
          <Suspense fallback={<div className="h-[420px] rounded-card bg-white" />}>
            <TaraChatPanel projectId={projectId} projectName={projectName} onClose={() => setOpen(false)} />
          </Suspense>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? "Close TARA AI chat" : "Open TARA AI assistant"}
        aria-expanded={open}
        className="group relative flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 rounded-full"
      >
        <span className="relative flex h-14 w-14 items-center justify-center rounded-full bg-burgundy text-white shadow-[0_14px_34px_-10px_rgba(42,13,21,0.7)] border border-gold transition-transform duration-200 group-hover:scale-105 active:scale-95">
          {open ? (
            <X className="h-6 w-6 relative z-10" />
          ) : (
            <span className="relative z-10 flex flex-col items-center justify-center">
              <TaraLogo size={32} />
            </span>
          )}
        </span>
      </button>
    </div>
  );
}
