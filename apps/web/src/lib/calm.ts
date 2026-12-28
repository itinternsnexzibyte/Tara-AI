import { useSyncExternalStore } from "react";

const calm = () => matchMedia("(prefers-reduced-motion: reduce)");
const onCalmChange = (tell: () => void) => {
  const query = calm();
  query.addEventListener("change", tell);
  return () => query.removeEventListener("change", tell);
};

/** Whether the visitor has asked their device for less movement. */
export const useCalm = () => useSyncExternalStore(onCalmChange, () => calm().matches, () => false);
