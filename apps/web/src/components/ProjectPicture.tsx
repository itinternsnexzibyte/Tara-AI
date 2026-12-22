import React from "react";
import { PropertyIllustration, type HeroTheme } from "@tara/ui";
import { mediaUrl } from "../lib/api.js";

/** The project's own photo, or a drawing when none was uploaded. */
export function ProjectPicture({ name, image, theme, className = "h-full w-full" }: { name: string; image?: string; theme: HeroTheme; className?: string }) {
  const [broken, setBroken] = React.useState(false);
  if (!image || broken) return <PropertyIllustration theme={theme} className={className} />;
  return <img src={mediaUrl(image)} alt={name} className={`${className} object-cover`} onError={() => setBroken(true)} />;
}

/** YouTube links play on the page; everything else opens in a new tab. */
export function ProjectVideo({ url, title }: { url: string; title: string }) {
  const id = /(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/))([\w-]{11})/.exec(url)?.[1];
  if (!id) {
    return /^https?:\/\//i.test(url) ? (
      <a href={url} target="_blank" rel="noreferrer" className="inline-block text-[14px] font-bold text-[#4169E1] hover:underline">
        Watch the project video
      </a>
    ) : null;
  }
  return (
    <iframe
      src={`https://www.youtube-nocookie.com/embed/${id}`}
      title={title}
      loading="lazy"
      allowFullScreen
      allow="encrypted-media; picture-in-picture"
      className="aspect-video w-full rounded-[14px] border border-[#D0D1DB]"
    />
  );
}
