import React from "react";

export type HeroTheme =
  | "lakeview"
  | "greenfield"
  | "courtyard"
  | "orchard"
  | "sunrise"
  | "cedar";

const skyMap: Record<HeroTheme, string> = {
  lakeview: "#D8E5DF",
  greenfield: "#EFE3CF",
  courtyard: "#D7E3EC",
  orchard: "#E4EBD9",
  sunrise: "#F2E2D2",
  cedar: "#DCE7E3",
};

/**
 * Calm, architectural illustration matching the Tara Homes design system mockups.
 */
export function PropertyIllustration({
  theme = "lakeview",
  className = "w-full h-full",
}: {
  theme?: HeroTheme;
  className?: string;
}) {
  const sky = skyMap[theme] ?? skyMap.lakeview;
  return (
    <svg
      viewBox="0 0 420 260"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label="Architectural illustration of residential buildings"
    >
      <rect width="420" height="260" fill={sky} />
      {/* Subtle sun/arch highlight */}
      <circle cx="348" cy="54" r="24" fill="#FFFFFF" fillOpacity="0.45" />
      {/* Ground */}
      <rect y="218" width="420" height="42" fill="#5D7E63" />

      {/* Left mid-rise tower */}
      <rect x="34" y="96" width="94" height="122" fill="#3B7266" />
      <rect x="30" y="90" width="102" height="6" fill="#B8863B" />
      {[112, 138, 164, 190].map((y) =>
        [48, 74, 100].map((x) => (
          <rect
            key={`l-${x}-${y}`}
            x={x}
            y={y}
            width="14"
            height="14"
            rx="1.5"
            fill={(x + y) % 3 === 0 ? "#F4E4C1" : "#D6E8E2"}
          />
        ))
      )}

      {/* Center signature dark teal tower */}
      <rect x="142" y="42" width="124" height="176" fill="#0A302C" />
      <rect x="136" y="36" width="136" height="6" fill="#B8863B" />
      {[58, 86, 114, 142, 170].map((y) =>
        [158, 186, 214, 240].map((x) => (
          <rect
            key={`c-${x}-${y}`}
            x={x}
            y={y}
            width="14"
            height="16"
            rx="1.5"
            fill={(x + y) % 4 === 0 ? "#EBD4A7" : "#DCE9E4"}
          />
        ))
      )}
      <rect x="190" y="194" width="28" height="24" fill="#0F4C45" />

      {/* Right contemporary block */}
      <rect x="280" y="116" width="102" height="102" fill="#56877B" />
      <rect x="276" y="110" width="110" height="6" fill="#B8863B" />
      {[130, 156, 182].map((y) =>
        [296, 324, 352].map((x) => (
          <rect
            key={`r-${x}-${y}`}
            x={x}
            y={y}
            width="16"
            height="14"
            rx="1.5"
            fill={(x + y) % 2 === 0 ? "#F2E2BE" : "#DCE9E4"}
          />
        ))
      )}

      {/* Trees */}
      <circle cx="24" cy="212" r="18" fill="#3B6148" />
      <circle cx="134" cy="214" r="14" fill="#2E513C" />
      <circle cx="272" cy="214" r="15" fill="#2E513C" />
      <circle cx="394" cy="210" r="20" fill="#3B6148" />
    </svg>
  );
}
