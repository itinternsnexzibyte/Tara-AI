import React, { useState } from "react";

export type HeroTheme =
  | "lakeview"
  | "greenfield"
  | "courtyard"
  | "orchard"
  | "sunrise"
  | "cedar";

const photoAltMap: Record<HeroTheme, string> = {
  lakeview: "Modern lake-facing apartment residences with landscaped courtyard in Hyderabad",
  greenfield: "Planned gated open residential plot layout with wide avenue roads in Hyderabad",
  courtyard: "Contemporary 4 BHK gated community courtyard villas with private lawns in Hyderabad",
  orchard: "High-rise residential apartment towers with gardens and clubhouse pool in Hyderabad",
  sunrise: "Premium gated residential enclave with tree-lined boulevard in Hyderabad",
  cedar: "Eco-friendly mid-rise apartments with greenery balconies and walking park in Hyderabad",
};

const skyMap: Record<HeroTheme, string> = {
  lakeview: "#18181F",
  greenfield: "#1D1E26",
  courtyard: "#14161F",
  orchard: "#1B1C24",
  sunrise: "#202029",
  cedar: "#16171E",
};

/**
 * The other sizes of a photograph, or null when there is only one.
 * - The website's own pictures exist as AVIF and WebP (see apps/web/scripts/optimise-images.mjs).
 * - Uploaded photos have a small copy: "…-l.webp" has "…-s.webp" beside it (see photos.ts in @tara/shared).
 */
export function photoSources(url: string): { avif?: string; main: string } | null {
  const own = /^(\/images\/projects\/[\w-]+)\.jpg$/.exec(url)?.[1];
  const sizes = (format: string) => [640, 828, 1344].map((w) => `${own}-${w}.${format} ${w}w`).join(", ");
  if (own) return { avif: sizes("avif"), main: sizes("webp") };
  const uploaded = /^(.+)-l(\.(?:jpg|png|webp))$/.exec(url);
  return uploaded ? { main: `${uploaded[1]}-s${uploaded[2]} 800w, ${url} 2000w` } : null;
}

/**
 * Shows a sample photograph for each property theme, with a clean SVG fallback
 * only if the image asset is unavailable.
 */
export function PropertyIllustration({
  theme = "lakeview",
  className = "w-full h-full",
  sizes = "(min-width: 768px) 50vw, 100vw",
  eager,
}: {
  theme?: HeroTheme;
  className?: string;
  sizes?: string;
  eager?: boolean;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const safeTheme: HeroTheme = theme in photoAltMap ? theme : "lakeview";

  if (!imgFailed) {
    const src = `/images/projects/${safeTheme}.jpg`;
    const small = photoSources(src)!;
    return (
      <picture className="contents">
        <source type="image/avif" srcSet={small.avif} sizes={sizes} />
        <source type="image/webp" srcSet={small.main} sizes={sizes} />
        <img
          loading={eager ? "eager" : "lazy"}
          fetchPriority={eager ? "high" : undefined}
          width={1200}
          height={900}
          src={src}
          alt={photoAltMap[safeTheme]}
          onError={() => setImgFailed(true)}
          className={`object-cover ${className}`}
        />
      </picture>
    );
  }

  const sky = skyMap[safeTheme];
  return (
    <svg
      viewBox="0 0 420 260"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label="Minimalist architectural illustration of modern residences"
    >
      <rect width="420" height="260" fill={sky} />
      {/* Subtle royal blue radial halo */}
      <circle cx="348" cy="54" r="42" fill="#4169E1" fillOpacity="0.16" />
      <circle cx="348" cy="54" r="18" fill="#D0D1DB" fillOpacity="0.22" />
      {/* Ground */}
      <rect y="218" width="420" height="42" fill="#101014" />
      <rect y="217" width="420" height="2" fill="#3D3D47" />

      {/* Left mid-rise tower */}
      <rect x="34" y="96" width="94" height="122" fill="#2A2B34" stroke="#3D3D47" strokeWidth="1" />
      <rect x="30" y="90" width="102" height="5" fill="#4169E1" />
      {[112, 138, 164, 190].map((y) =>
        [48, 74, 100].map((x) => (
          <rect
            key={`l-${x}-${y}`}
            x={x}
            y={y}
            width="14"
            height="14"
            rx="1.5"
            fill={(x + y) % 3 === 0 ? "#4169E1" : "#D0D1DB"}
            fillOpacity={(x + y) % 3 === 0 ? "0.9" : "0.75"}
          />
        ))
      )}

      {/* Center signature shadow-dark tower */}
      <rect x="142" y="42" width="124" height="176" fill="#101014" stroke="#3D3D47" strokeWidth="1.5" />
      <rect x="136" y="36" width="136" height="5" fill="#4169E1" />
      {[58, 86, 114, 142, 170].map((y) =>
        [158, 186, 214, 240].map((x) => (
          <rect
            key={`c-${x}-${y}`}
            x={x}
            y={y}
            width="14"
            height="16"
            rx="1.5"
            fill={(x + y) % 4 === 0 ? "#4169E1" : "#E6E6E6"}
            fillOpacity={(x + y) % 4 === 0 ? "0.95" : "0.85"}
          />
        ))
      )}
      <rect x="190" y="194" width="28" height="24" fill="#3D3D47" />

      {/* Right contemporary block */}
      <rect x="280" y="116" width="102" height="102" fill="#23242C" stroke="#3D3D47" strokeWidth="1" />
      <rect x="276" y="110" width="110" height="5" fill="#D0D1DB" />
      {[130, 156, 182].map((y) =>
        [296, 324, 352].map((x) => (
          <rect
            key={`r-${x}-${y}`}
            x={x}
            y={y}
            width="16"
            height="14"
            rx="1.5"
            fill={(x + y) % 2 === 0 ? "#4169E1" : "#D0D1DB"}
            fillOpacity={(x + y) % 2 === 0 ? "0.85" : "0.7"}
          />
        ))
      )}

      {/* Minimalist architectural landscape nodes */}
      <circle cx="24" cy="212" r="16" fill="#3D3D47" />
      <circle cx="134" cy="214" r="12" fill="#2A2B34" />
      <circle cx="272" cy="214" r="13" fill="#2A2B34" />
      <circle cx="394" cy="210" r="18" fill="#3D3D47" />
    </svg>
  );
}
