import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Camera, GitCompareArrows, Heart } from "lucide-react";
import { cn } from "@tara/ui";
import { useSaved } from "../context/SavedContext.js";
import { mediaUrl } from "../lib/api.js";
import { photoSet } from "../lib/photos.js";
import { listingUrl, priceText, specs, wholePrice, type Listing } from "../lib/listings.js";

const ring = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus";

/** A property's own photograph. Without one it says so, and never borrows a picture of somewhere else. */
export function ListingPhoto({ src, alt, sizes, className, eager }: { src?: string; alt: string; sizes?: string; className?: string; eager?: boolean }) {
  const [broken, setBroken] = useState(false);
  if (!src || broken) {
    return <div className={cn("flex items-center justify-center bg-beige text-[14px] text-muted", className)}>Photos on request</div>;
  }
  const small = photoSet(src);
  const photo = (
    <img loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : undefined} decoding="async" width={1200} height={900} src={mediaUrl(src)} alt={alt} onError={() => setBroken(true)} className={cn("object-cover", className)} />
  );
  return small ? (
    <picture className="contents">
      {small.avif && <source type="image/avif" srcSet={small.avif} sizes={sizes} />}
      <source srcSet={small.main} sizes={sizes} />
      {photo}
    </picture>
  ) : (
    photo
  );
}

/** Only shown when staff have recorded it. */
export function ListingBadges({ listing, className, plain }: { listing: Listing; className?: string; plain?: boolean }) {
  if (!listing.verified && !listing.featured) return null;
  return (
    <div className={cn("flex gap-2 text-[12px] font-semibold leading-4", className)}>
      {listing.verified && <span className={cn("px-2 py-1 text-ink", plain ? "bg-beige" : "bg-ivory")}>Verified</span>}
      {listing.featured && <span className="bg-gold px-2 py-1 text-ink">Featured</span>}
    </div>
  );
}

export function SaveButton({ listing, className, withText }: { listing: Listing; className?: string; withText?: boolean }) {
  const { favourites, toggleFavourite } = useSaved();
  const saved = favourites.includes(listing.id);
  return (
    <button type="button" aria-pressed={saved} aria-label={`Save ${listing.title}`} onClick={() => toggleFavourite(listing.id)} className={cn("inline-flex h-11 min-w-11 items-center justify-center gap-2", ring, className)}>
      <Heart className={cn("h-5 w-5 shrink-0 transition-colors", saved && "fill-burgundy text-burgundy")} aria-hidden="true" />
      {withText && (saved ? "Saved" : "Save")}
    </button>
  );
}

export function CompareButton({ listing, className }: { listing: Listing; className?: string }) {
  const { compare, toggleCompare } = useSaved();
  const chosen = compare.includes(listing.id);
  return (
    <button type="button" aria-pressed={chosen} aria-label={`Compare ${listing.title}`} onClick={() => toggleCompare(listing.id)} className={cn("inline-flex h-11 min-w-11 items-center justify-center gap-2", ring, chosen && "font-semibold text-burgundy", className)}>
      <GitCompareArrows className="h-5 w-5 shrink-0" aria-hidden="true" />
      {chosen ? "Comparing" : "Compare"}
    </button>
  );
}

export function ListingCard({ listing: l, row, eager, heading: Heading = "h3", sizes = "(min-width: 1280px) 33vw, (min-width: 640px) 50vw, 100vw" }: { listing: Listing; row?: boolean; eager?: boolean; heading?: "h2" | "h3"; sizes?: string }) {
  const whole = wholePrice(l);
  return (
    <article className={cn("group flex flex-col border-b border-line", row && "sm:flex-row sm:gap-7 sm:pb-6")}>
      <div className={cn("relative aspect-[4/3] shrink-0 overflow-hidden bg-beige", row && "sm:w-[42%] sm:max-w-[380px] sm:self-start")}>
        {/* The title below is the real link; this one only makes the photograph clickable */}
        <Link to={listingUrl(l)} tabIndex={-1} aria-hidden="true" className="block h-full">
          <ListingPhoto src={l.images[0]} alt="" sizes={sizes} eager={eager} className="h-full w-full transition-transform duration-[900ms] ease-out group-hover:scale-[1.035]" />
        </Link>
        <ListingBadges listing={l} className="absolute left-3 top-3" />
        <SaveButton listing={l} className="absolute right-2 top-2 bg-ivory text-ink hover:text-burgundy" />
        {l.images.length > 1 && (
          <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 bg-night/85 px-2 py-1 text-[12px] font-semibold text-white">
            <Camera className="h-3.5 w-3.5" aria-hidden="true" /> {l.images.length} <span className="sr-only">photos</span>
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col pt-4">
        <p className="text-[17px] font-semibold tabular-nums">
          {priceText(l)}
          {whole && <span className="block text-[14px] font-normal text-muted">{whole}</span>}
        </p>
        <Heading className="mt-2 font-display text-[26px] font-medium leading-8">
          <Link to={listingUrl(l)} className={cn("transition-colors hover:text-burgundy", ring)}>
            {l.title}
          </Link>
        </Heading>
        {l.location && <p className="mt-1 text-[15px] text-muted">{l.location.name}</p>}
        <p className="mt-2 text-[15px]">{specs(l).join(", ")}</p>
        <div className="mt-auto flex items-center justify-between pb-2 pt-3 text-[14px]">
          <CompareButton listing={l} className="-ml-1 px-1 hover:text-burgundy" />
          <Link to={listingUrl(l)} aria-hidden="true" tabIndex={-1} className="inline-flex min-h-11 items-center font-semibold text-burgundy hover:text-ink">
            View details
          </Link>
        </div>
      </div>
    </article>
  );
}
