import React from "react";
import { ShieldCheck } from "lucide-react";
import { Button } from "@tara/ui";

/** Published demo passwords must not be offered on a live site unless someone asks for it at build time. */
export const SHOW_DEMO_LOGINS = import.meta.env.DEV || import.meta.env.VITE_SHOW_DEMO_LOGINS === "true";

const ACCOUNTS = [
  ["Admin", "admin.tara@gmail.com", "Admin@1234"],
  ["Manager", "manager.tara@gmail.com", "Manager@1234"],
  ["Executive", "executive.tara@gmail.com", "Executive@1234"],
] as const;

export function DemoLogins({ onPick }: { onPick: (email: string, password: string) => void }) {
  if (!SHOW_DEMO_LOGINS) return null;
  return (
    <div className="mt-6 border-t border-[#D0D1DB] pt-4">
      <p className="flex items-center gap-1.5 text-[12px] font-semibold text-[#3D3D47]">
        <ShieldCheck className="h-4 w-4 text-[#4169E1]" /> Sample accounts (1-click fill)
      </p>
      <div className="mt-2.5 grid grid-cols-3 gap-2">
        {ACCOUNTS.map(([name, email, password]) => (
          <Button key={name} size="sm" variant="secondary" onClick={() => onPick(email, password)}>
            {name}
          </Button>
        ))}
      </div>
    </div>
  );
}
