import React, { useId } from "react";

/**
 * Unique Tara AI brand mark:
 * Fuses an architectural pitched roofline + twin skyline pillars with a 4-point guiding Star ("Tara")
 * and an AI orbital spark in champagne gold on burgundy.
 */
export function TaraLogo({
  size = 38,
  className = "",
}: {
  size?: number;
  className?: string;
}) {
  const id = useId();
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 44 44"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label="Tara AI logo"
    >
      <defs>
        <linearGradient id={`${id}-bg`} x1="2" y1="2" x2="42" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#5C2333" />
          <stop offset="55%" stopColor="#421522" />
          <stop offset="100%" stopColor="#2A0D15" />
        </linearGradient>
        <linearGradient id={`${id}-blue`} x1="10" y1="6" x2="34" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#EDE6DC" />
          <stop offset="55%" stopColor="#C6A36A" />
          <stop offset="100%" stopColor="#9A7536" />
        </linearGradient>
      </defs>

      {/* Precision rounded badge frame */}
      <rect x="1" y="1" width="42" height="42" rx="11" fill={`url(#${id}-bg)`} stroke="#C6A36A" strokeOpacity="0.55" strokeWidth="1.2" />

      {/* Architectural chevron roofline / home arch */}
      <path
        d="M9 22.5L22 10.5L35 22.5"
        stroke="#F8F5EF"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Modern twin residence pillars forming subtle 'T' negative space */}
      <path
        d="M14.5 23.5V33.5H19.5V27.5H24.5V33.5H29.5V23.5"
        stroke="#EDE6DC"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* 4-point guiding Star ("Tara") + AI intelligence spark at the apex */}
      <path
        d="M22 14.2L23.35 18.65L27.8 20L23.35 21.35L22 25.8L20.65 21.35L16.2 20L20.65 18.65L22 14.2Z"
        fill={`url(#${id}-blue)`}
      />
      <circle cx="32.5" cy="12" r="2.1" fill="#C6A36A" />
      <circle cx="32.5" cy="12" r="0.9" fill="#FFFFFF" />
    </svg>
  );
}
