import { useEffect } from "react";

declare global {
  interface Window {
    /** Set by the page itself while it waits for its script (EARLY in apps/api/src/website.ts). */
    taraReady?: () => void;
  }
}

/** Put this at the end of a page's content: once it is live, taps and typing from before that are carried out. */
export function Ready() {
  useEffect(() => window.taraReady?.(), []);
  return null;
}
