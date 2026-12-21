import React, { useEffect, useState } from "react";
import { X } from "lucide-react";
import { TaraLogo } from "@tara/ui";
import { TaraChatPanel } from "./TaraChatPanel.js";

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
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end gap-3">
      {open && (
        <div
          className="tara-fade-up w-[380px] max-w-[calc(100vw-2.5rem)] rounded-[16px] shadow-[0_28px_70px_-16px_rgba(16,16,20,0.55)]"
          role="dialog"
          aria-label="TARA AI assistant chat"
        >
          <TaraChatPanel
            projectId={projectId}
            projectName={projectName}
            onClose={() => setOpen(false)}
          />
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? "Close TARA AI chat" : "Open TARA AI assistant"}
        aria-expanded={open}
        className="group relative flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4169E1] focus-visible:ring-offset-2 rounded-full"
      >
        {!open && (
          <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-[#3D3D47] bg-[#101014]/95 px-3.5 py-1.5 text-[13px] font-bold text-white shadow-lg transition-all duration-200 group-hover:border-[#4169E1]">
            <span className="h-2 w-2 rounded-full bg-[#4169E1] animate-pulse" />
            TARA AI
          </span>
        )}

        <span className="relative flex h-16 w-16 items-center justify-center rounded-full bg-[#4169E1] text-white shadow-[0_14px_34px_-6px_rgba(65,105,225,0.75)] border-2 border-white/25 transition-transform duration-200 group-hover:scale-105 active:scale-95">
          {!open && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-full bg-[#4169E1] animate-ping opacity-25"
            />
          )}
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
