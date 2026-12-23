import React from "react";
import { ShieldCheck } from "lucide-react";
import type { StaffPortal } from "@tara/shared";
import { Button } from "@tara/ui";

/** Published demo passwords must not be offered on a live site unless someone asks for it at build time. */
export const SHOW_DEMO_LOGINS = import.meta.env.DEV || import.meta.env.VITE_SHOW_DEMO_LOGINS === "true";

const ACCOUNTS = [
  ["admin", "Admin", "admin.tara@gmail.com", "Admin@1234"],
  ["manager", "Manager", "manager.tara@gmail.com", "Manager@1234"],
  ["executive", "Executive", "executive.tara@gmail.com", "Executive@1234"],
] as const;

export function DemoLogins({ onPick, portal }: { onPick: (email: string, password: string) => void; portal?: StaffPortal }) {
  if (!SHOW_DEMO_LOGINS) return null;
  return (
    <div className="mt-6 border-t border-line pt-4">
      <p className="flex items-center gap-1.5 text-[12px] font-semibold text-muted">
        <ShieldCheck className="h-4 w-4 text-burgundy" /> Sample accounts (1-click fill)
      </p>
      <div className="mt-2.5 grid grid-cols-3 gap-2">
        {ACCOUNTS.filter(([key]) => !portal || key === portal).map(([, name, email, password]) => (
          <Button key={name} size="sm" variant="secondary" onClick={() => onPick(email, password)}>
            {name}
          </Button>
        ))}
      </div>
    </div>
  );
}
