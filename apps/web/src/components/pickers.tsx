import React, { useState } from "react";
import { Input, Select } from "@tara/ui";
import { useApi } from "./CrmKit.js";

type SelectProps = React.ComponentProps<typeof Select>;
interface Named {
  id: string;
  name: string;
}

export const useProjects = () => useApi<{ items: Array<Named & { slug: string }> }>("/api/projects").data?.items ?? [];

export function ProjectSelect({ blank = "No project", ...props }: SelectProps & { blank?: string }) {
  const projects = useProjects();
  return (
    <Select label="Project" {...props}>
      <option value="">{blank}</option>
      {projects.map((p) => (
        <option key={p.id} value={p.id}>
          {p.name}
        </option>
      ))}
    </Select>
  );
}

export function OwnerSelect({ blank = "Unassigned", ...props }: SelectProps & { blank?: string }) {
  const { data } = useApi<{ items: Array<Named & { role: string }> }>("/api/auth/users");
  return (
    <Select label="Owner" {...props}>
      <option value="">{blank}</option>
      {data?.items.map((u) => (
        <option key={u.id} value={u.id}>
          {u.name}
        </option>
      ))}
    </Select>
  );
}

export interface LeadOption extends Named {
  phone: string;
  optedOut: boolean;
  projectId: string | null;
}

/** Searches on the server, so it also finds leads beyond the first page. */
export function LeadPicker({ value, onPick }: { value: LeadOption | null; onPick: (lead: LeadOption | null) => void }) {
  const [search, setSearch] = useState("");
  const { data, isFetching } = useApi<{ items: LeadOption[] }>(`/api/leads?limit=20&search=${encodeURIComponent(search.trim())}`);
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Input label="Find lead" placeholder="Name or phone" value={search} onChange={(e) => setSearch(e.target.value)} />
      <Select
        label={isFetching ? "Lead (searching…)" : "Lead"}
        id="lead-picker"
        required
        value={value?.id ?? ""}
        onChange={(e) => onPick(data?.items.find((l) => l.id === e.target.value) ?? null)}
      >
        <option value="">Choose a lead</option>
        {value && !data?.items.some((l) => l.id === value.id) && <option value={value.id}>{value.name}</option>}
        {data?.items.map((l) => (
          <option key={l.id} value={l.id}>
            {l.name} ({l.phone}){l.optedOut ? " — opted out" : ""}
          </option>
        ))}
      </Select>
    </div>
  );
}
