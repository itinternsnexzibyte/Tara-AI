import { useEffect } from "react";
import { pageTitle } from "@tara/shared";

const TAGS = { description: "name", robots: "name", "og:title": "property", "og:description": "property", "og:url": "property", "og:image": "property" } as const;

function setMeta(key: keyof typeof TAGS, content: string | undefined) {
  let tag = document.head.querySelector<HTMLMetaElement>(`meta[${TAGS[key]}="${key}"]`);
  if (!content) return tag?.remove();
  if (!tag) {
    tag = document.createElement("meta");
    tag.setAttribute(TAGS[key], key);
    document.head.append(tag);
  }
  tag.content = content;
}

/** The public address of the website. The server writes it into the first page, whatever name the visitor used. */
let known: string | undefined;
export const setSiteOrigin = (origin: string) => void (known = origin);
export function siteOrigin(): string {
  if (known) return known;
  const canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href;
  return (known = canonical ? new URL(canonical).origin : window.location.origin);
}

/**
 * Keeps the title and search details right while somebody moves between pages. The server already sent them for the
 * first page (apps/api/src/website.ts). Without a `path`, search engines are asked not to list the page.
 */
export function SeoHead({ title, description, path, image, jsonLd }: { title: string; description?: string; path?: string; image?: string; jsonLd?: object[] }) {
  const origin = siteOrigin();
  const url = path && `${origin}${path}`;
  const picture = image?.startsWith("/") ? `${origin}${image}` : image;
  const data = jsonLd?.length ? JSON.stringify(jsonLd) : "";
  useEffect(() => {
    document.title = pageTitle(title);
    setMeta("description", description);
    setMeta("robots", url ? undefined : "noindex");
    setMeta("og:title", pageTitle(title));
    setMeta("og:description", description);
    setMeta("og:url", url);
    setMeta("og:image", picture);

    let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (url && !canonical) {
      canonical = document.createElement("link");
      canonical.rel = "canonical";
      document.head.append(canonical);
    }
    if (canonical) {
      if (url) canonical.href = url;
      else canonical.remove();
    }

    let script = document.getElementById("tara-json-ld");
    if (data && !script) {
      script = document.createElement("script");
      script.id = "tara-json-ld";
      script.setAttribute("type", "application/ld+json");
      document.head.append(script);
    }
    if (script) {
      if (data) script.textContent = data;
      else script.remove();
    }
  }, [title, description, url, picture, data]);
  return null;
}
