import React, { createContext, startTransition, useContext, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { setTemperatureThresholds, type Permission, type Role, type StaffPortal } from "@tara/shared";
import { apiFetch, setAccessToken } from "../lib/api.js";

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: Role;
}
interface Session {
  accessToken: string;
  user: SessionUser;
  permissions: Permission[];
  thresholds: { hot: number; warm: number };
}

interface AuthContextValue {
  user: SessionUser | null;
  loading: boolean;
  /** True when the user has any of the given permissions. The API checks again on every request. */
  can: (...permissions: Permission[]) => boolean;
  /** Staff login pages name themselves, so the API can refuse accounts that belong to another one. */
  login: (email: string, password: string, portal?: StaffPortal) => Promise<SessionUser>;
  register: (input: { name: string; email: string; phone?: string; password: string }) => Promise<SessionUser>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<SessionUser>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const qc = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  // A slow first session check must not overwrite a login that finished before it
  const signedIn = useRef(false);

  function adopt(next: Session | null) {
    setAccessToken(next?.accessToken ?? null);
    if (next) setTemperatureThresholds(next.thresholds.hot, next.thresholds.warm);
    setSession(next);
  }

  async function open(path: string, body: object): Promise<SessionUser> {
    const next = await apiFetch<Session>(path, { method: "POST", body: JSON.stringify(body) });
    signedIn.current = true;
    adopt(next);
    return next.user;
  }

  useEffect(() => {
    // A guest gets an empty answer
    const settle = (next: Session | null) =>
      // Lower priority, so the page answers a tap before it redraws for the session
      startTransition(() => {
        if (!signedIn.current) adopt(next);
        setLoading(false);
      });
    apiFetch<Partial<Session>>("/api/auth/refresh?optional=1", { method: "POST" })
      .then((next) => settle(next.accessToken ? (next as Session) : null))
      .catch(() => settle(null));
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user: session?.user ?? null,
        loading,
        can: (...wanted) => wanted.some((p) => session?.permissions.includes(p)),
        login: (email, password, portal) => open("/api/auth/login", { email, password, portal }),
        register: (input) => open("/api/auth/register", input),
        changePassword: (currentPassword, newPassword) => open("/api/auth/change-password", { currentPassword, newPassword }),
        logout: async () => {
          await apiFetch("/api/auth/logout", { method: "POST" }).catch(() => {});
          adopt(null);
          qc.clear(); // the next person on this computer must not see cached records
        },
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
