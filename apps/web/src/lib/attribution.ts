const KEY = "tara:utm";
type Utm = { utmSource?: string; utmMedium?: string; utmCampaign?: string };

/** Remembers the ad link a visitor came from, for this browser session only. */
export function captureAttribution(search = window.location.search): void {
  const p = new URLSearchParams(search);
  if (!p.has("utm_source") && !p.has("utm_campaign")) return;
  const pick = (k: string) => p.get(k)?.trim().slice(0, 100) || undefined;
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ utmSource: pick("utm_source"), utmMedium: pick("utm_medium"), utmCampaign: pick("utm_campaign") }));
  } catch {
    // Storage can be blocked; the enquiry then simply has no campaign
  }
}

export function getAttribution(): Utm {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? "{}") as Utm;
  } catch {
    return {};
  }
}

/** The lead source that belongs to an ad link, so ad leads are not counted as plain website leads. */
export function sourceFromUtm(utmSource?: string): string | undefined {
  const s = utmSource?.toLowerCase() ?? "";
  if (/meta|facebook|instagram|^fb$|^ig$/.test(s)) return "META_ADS";
  if (/google/.test(s)) return "GOOGLE_ADS";
  if (/qr/.test(s)) return "QR_CODE";
  if (/whatsapp/.test(s)) return "WHATSAPP";
  if (/social|youtube|linkedin/.test(s)) return "ORGANIC_SOCIAL";
  return undefined;
}
