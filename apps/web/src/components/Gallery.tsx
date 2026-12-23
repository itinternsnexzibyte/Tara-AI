import React, { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { cn } from "@tara/ui";
import { mediaUrl } from "../lib/api.js";
import { ListingPhoto } from "./ListingCard.js";

const round = "flex h-12 w-12 items-center justify-center text-white hover:text-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold";

/** The browser's own modal dialog keeps the keyboard inside and closes on Escape. */
function Lightbox({ images, title, at, onMove, onClose }: { images: string[]; title: string; at: number; onMove: (i: number) => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const touchX = useRef<number | null>(null);
  useEffect(() => {
    const el = ref.current;
    // React removes the dialog before it can hand focus back itself
    const opener = document.activeElement as HTMLElement | null;
    if (el && !el.open) el.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
      el?.close();
      opener?.focus();
    };
  }, []);
  const step = (by: number) => onMove((at + by + images.length) % images.length);
  return (
    <dialog
      ref={ref}
      aria-label={`Photographs of ${title}`}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") step(1);
        if (e.key === "ArrowLeft") step(-1);
      }}
      onTouchStart={(e) => { touchX.current = e.touches[0]?.clientX ?? null; }}
      onTouchEnd={(e) => {
        const moved = (e.changedTouches[0]?.clientX ?? 0) - (touchX.current ?? 0);
        if (touchX.current !== null && Math.abs(moved) > 50) step(moved < 0 ? 1 : -1);
        touchX.current = null;
      }}
      className="m-0 h-dvh max-h-none w-screen max-w-none bg-night p-0 text-white"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between px-4 py-2 sm:px-8">
          <p aria-live="polite" className="text-[15px] tabular-nums">
            Photo {at + 1} of {images.length}
          </p>
          <button type="button" onClick={onClose} aria-label="Close photographs" className={round}>
            <X className="h-6 w-6" />
          </button>
        </div>
        <div className="relative min-h-0 flex-1">
          <img key={images[at]} src={mediaUrl(images[at]!)} alt={`${title}, photo ${at + 1}`} className="absolute inset-0 h-full w-full object-contain" />
        </div>
        <div className={cn("flex justify-center gap-6 py-3", images.length < 2 && "invisible")}>
          <button type="button" onClick={() => step(-1)} aria-label="Previous photo" className={round}>
            <ChevronLeft className="h-7 w-7" />
          </button>
          <button type="button" onClick={() => step(1)} aria-label="Next photo" className={round}>
            <ChevronRight className="h-7 w-7" />
          </button>
        </div>
      </div>
    </dialog>
  );
}

export function Gallery({ images, title }: { images: string[]; title: string }) {
  const [open, setOpen] = useState<number | null>(null);
  if (!images.length) return <ListingPhoto alt="" className="h-[220px] w-full" />;
  const side = images.length >= 3 ? images.slice(1, 3) : [];
  const tile = "group relative block h-full w-full overflow-hidden bg-beige focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-gold";
  return (
    <div className={cn("relative -mx-4 grid gap-2 sm:mx-0", side.length && "sm:h-[440px] sm:grid-cols-3 sm:grid-rows-2 lg:h-[600px]")}>
      <button type="button" onClick={() => setOpen(0)} aria-label="Open photo 1" className={cn(tile, side.length ? "aspect-[4/3] sm:col-span-2 sm:row-span-2 sm:aspect-auto" : "aspect-[4/3] sm:aspect-[16/8]")}>
        <ListingPhoto src={images[0]} alt={title} eager sizes="(min-width: 640px) 67vw, 100vw" className="absolute inset-0 h-full w-full" />
      </button>
      {side.map((src, i) => (
        <button key={src} type="button" onClick={() => setOpen(i + 1)} aria-label={`Open photo ${i + 2}`} className={cn(tile, "hidden sm:block")}>
          <ListingPhoto src={src} alt="" sizes="33vw" className="absolute inset-0 h-full w-full transition-transform duration-[900ms] group-hover:scale-[1.035]" />
        </button>
      ))}
      {images.length > 1 && (
        <button type="button" onClick={() => setOpen(0)} className="absolute bottom-3 left-3 h-11 bg-ivory px-4 text-[14px] font-semibold text-ink hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus sm:bottom-4 sm:left-auto sm:right-4">
          See all {images.length} photos
        </button>
      )}
      {open !== null && <Lightbox images={images} title={title} at={open} onMove={setOpen} onClose={() => setOpen(null)} />}
    </div>
  );
}
