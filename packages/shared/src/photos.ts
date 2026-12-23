/** Longest side of the two copies that are stored for every uploaded photo. */
export const PHOTO_SIZES = { large: 2000, small: 800 } as const;

/** A photo stored as "…-l.webp" has a smaller copy beside it, "…-s.webp". Older photos have only one size. */
export const smallPhoto = (url: string): string | null => (/-l\.(jpg|png|webp)$/.test(url) ? url.replace(/-l(\.\w+)$/, "-s$1") : null);
