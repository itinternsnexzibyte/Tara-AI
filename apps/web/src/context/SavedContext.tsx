import React, { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { MAX_COMPARE, MAX_FAVOURITES } from "@tara/shared";
import { apiFetch, ApiClientError } from "../lib/api.js";
import { useAuth } from "./AuthContext.js";

const FAVOURITES = "thp.favourites";
const COMPARE = "thp.compare";
interface Saved {
  listingIds: string[];
  unavailable: number;
}
interface SavedValue {
  favourites: string[];
  /** Saved to the account, but sold or withdrawn since. */
  unavailable: number;
  toggleFavourite: (id: string) => void;
  compare: string[];
  toggleCompare: (id: string) => void;
  clearCompare: () => void;
  notice: string | null;
}

function read(key: string, max: number): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string").slice(0, max) : [];
  } catch {
    return []; // Private windows can refuse storage; saving then lasts until the page closes
  }
}
function write(key: string, ids: string[]) {
  try {
    if (ids.length) localStorage.setItem(key, JSON.stringify(ids));
    else localStorage.removeItem(key);
  } catch {
    /* see read() */
  }
}

/** A list of ids kept in this browser and shared between its tabs. */
function useStoredIds(key: string, max: number) {
  // The server cannot know what this browser keeps, so read it just before the first paint
  const [ids, setState] = useState<string[]>([]);
  // Always the newest list, so a second quick tap builds on the first even before the page has redrawn
  const latest = useRef(ids);
  const setIds = (next: string[]) => {
    latest.current = next;
    setState(next);
  };
  useLayoutEffect(() => {
    const kept = read(key, max);
    if (kept.length) setIds(kept);
    const onStorage = (e: StorageEvent) => (e.key === key || e.key === null) && setIds(read(key, max));
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [key, max]);
  return [ids, (next: string[]) => { write(key, next); setIds(next); }, latest] as const;
}

const SavedContext = createContext<SavedValue | null>(null);

/** Favourites and comparison. Guests keep them in the browser; signing in moves favourites to the account. */
export function SavedProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [guest, setGuest, latestGuest] = useStoredIds(FAVOURITES, MAX_FAVOURITES);
  const [compare, setCompare, latestCompare] = useStoredIds(COMPARE, MAX_COMPARE);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(timer);
  }, [notice]);

  const key = ["favourites", user?.id];
  const account = useQuery({
    queryKey: key,
    enabled: Boolean(user),
    queryFn: async () => {
      const waiting = read(FAVOURITES, MAX_FAVOURITES);
      if (!waiting.length) return apiFetch<Saved>("/api/favourites");
      try {
        const merged = await apiFetch<Saved>("/api/favourites", { method: "POST", body: JSON.stringify({ listingIds: waiting }) });
        setGuest([]);
        return merged;
      } catch (err) {
        // The account is full: show what it has and leave the browser's list where it is
        if (err instanceof ApiClientError && err.status === 409) return apiFetch<Saved>("/api/favourites");
        throw err;
      }
    },
  });
  const favourites = user ? (account.data?.listingIds ?? guest) : guest;

  async function toggleFavourite(id: string) {
    const now = user ? (qc.getQueryData<Saved>(key)?.listingIds ?? favourites) : latestGuest.current;
    const saved = now.includes(id);
    const next = saved ? now.filter((f) => f !== id) : [id, ...now];
    if (next.length > MAX_FAVOURITES) return setNotice(`You can save up to ${MAX_FAVOURITES} properties. Remove one to add another.`);
    if (!user) return setGuest(next);
    await qc.cancelQueries({ queryKey: key });
    qc.setQueryData<Saved>(key, (old) => ({ unavailable: old?.unavailable ?? 0, listingIds: next }));
    try {
      const body = saved
        ? await apiFetch<Saved>(`/api/favourites/${id}`, { method: "DELETE" })
        : await apiFetch<Saved>("/api/favourites", { method: "POST", body: JSON.stringify({ listingIds: [id] }) });
      qc.setQueryData(key, body);
    } catch (err) {
      setNotice(err instanceof ApiClientError ? err.message : "Your favourites could not be updated. Check your connection and try again.");
      void qc.invalidateQueries({ queryKey: key });
    }
  }

  function toggleCompare(id: string) {
    const compare = latestCompare.current;
    if (compare.includes(id)) return setCompare(compare.filter((c) => c !== id));
    if (compare.length >= MAX_COMPARE) return setNotice(`You can compare up to ${MAX_COMPARE} properties. Remove one to add another.`);
    setCompare([...compare, id]);
  }

  return (
    <SavedContext.Provider
      value={{ favourites, unavailable: user ? (account.data?.unavailable ?? 0) : 0, toggleFavourite, compare, toggleCompare, clearCompare: () => setCompare([]), notice }}
    >
      {children}
    </SavedContext.Provider>
  );
}

export function useSaved() {
  const ctx = useContext(SavedContext);
  if (!ctx) throw new Error("useSaved must be used inside SavedProvider");
  return ctx;
}
