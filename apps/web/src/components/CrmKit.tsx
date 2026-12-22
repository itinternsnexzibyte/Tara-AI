import React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { formatPriceInr } from "@tara/shared";
import { Button, ErrorState, Skeleton, Table } from "@tara/ui";
import { ApiClientError, apiFetch } from "../lib/api.js";

/** ENUM_VALUE -> "Enum value" */
export const label = (v: string) => (v.charAt(0) + v.slice(1).toLowerCase()).replace(/_/g, " ");

export const dateTime = (v: string | Date | null | undefined) =>
  v
    ? new Date(v).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" })
    : "—";

/** Money totals; unlike a property price, zero is a real value here. */
export const money = (paise: number) => (paise > 0 ? formatPriceInr(paise) : "₹0");

/** Value for a datetime-local input, in the browser's own time zone. */
export const localInput = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);

export const errorText = (err: unknown) => (err instanceof Error ? err.message : "Something went wrong. Please try again.");

export function PageHeader({ title, description, children }: { title: string; description?: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 className="font-display text-[30px] leading-[38px] font-semibold text-[#0A302C]">{title}</h1>
        {description && <p className="max-w-2xl text-[14px] text-[#52635F]">{description}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}

export interface NoticeValue {
  ok: boolean;
  text: string;
}
export function Notice({ value }: { value: NoticeValue | null }) {
  if (!value) return null;
  return (
    <p
      role={value.ok ? "status" : "alert"}
      className={`rounded-[10px] border px-4 py-3 text-[14px] ${
        value.ok ? "border-[#C8DBD0] bg-[#DDE8E2]/60 text-[#0A302C]" : "border-[#F6C8C3] bg-[#FDECEA] text-[#B23A32]"
      }`}
    >
      {value.text}
    </p>
  );
}

export function DataTable({ head, children }: { head: string[]; children: React.ReactNode }) {
  return (
    <Table>
      <thead className="bg-[#F6F7F4] text-[13px] font-semibold text-[#52635F]">
        <tr>
          {head.map((h) => (
            <th key={h} scope="col" className="px-4 py-3">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-[#D5DDD9] [&_td]:px-4 [&_td]:py-3 [&_td>div.flex-wrap]:min-w-[190px]">{children}</tbody>
    </Table>
  );
}

export function useApi<T>(path: string, enabled = true) {
  return useQuery({
    queryKey: ["api", path],
    queryFn: () => apiFetch<T>(path),
    enabled,
    // Keep the old list on screen while a new filter or page loads
    placeholderData: (previous, last) => (path.includes("?") && String(last?.queryKey[1]).split("?")[0] === path.split("?")[0] ? previous : undefined),
  });
}

/** Loading and error states for a page's main query. */
export function QueryView<T>({ query, children }: { query: ReturnType<typeof useApi<T>>; children: (data: T) => React.ReactNode }) {
  if (query.isLoading) return <Skeleton className="h-64" />;
  if (query.error || !query.data) return <ErrorState message={errorText(query.error)} onRetry={() => void query.refetch()} />;
  return <>{children(query.data)}</>;
}

/**
 * Sends a change, shows the result and refreshes every list.
 * `fields` holds the API's per-field messages for the form.
 */
export function useAction() {
  const qc = useQueryClient();
  const [notice, setNotice] = React.useState<NoticeValue | null>(null);
  const [fields, setFields] = React.useState<Record<string, string>>({});
  const mutation = useMutation({
    mutationFn: ({ method, path, body }: { method: string; path: string; body?: unknown; done?: string | ((res: never) => string); then?: (res: never) => void }) =>
      apiFetch<never>(path, { method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) }),
    onMutate: () => {
      setNotice(null);
      setFields({});
    },
    onSuccess: (res, v) => {
      if (v.done) setNotice({ ok: true, text: typeof v.done === "function" ? v.done(res) : v.done });
      void qc.invalidateQueries();
      v.then?.(res);
    },
    onError: (err) => {
      setNotice({ ok: false, text: errorText(err) });
      if (err instanceof ApiClientError && err.fields) setFields(err.fields);
    },
  });
  return { run: mutation.mutate, pending: mutation.isPending, notice, setNotice, fields };
}

export function FormButtons({ onCancel, pending, submit = "Save" }: { onCancel: () => void; pending?: boolean; submit?: string }) {
  return (
    <div className="flex justify-end gap-2 pt-2">
      <Button variant="secondary" onClick={onCancel}>
        Cancel
      </Button>
      <Button type="submit" loading={pending}>
        {submit}
      </Button>
    </div>
  );
}

export function CheckField({ text, checked, onChange }: { text: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-start gap-2.5 text-[14px] text-[#17211F]">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-[#0F4C45]" />
      <span>{text}</span>
    </label>
  );
}

/** Reads a form's named fields; empty ones become undefined. */
export function formValues(e: React.FormEvent<HTMLFormElement>): Record<string, string | undefined> {
  e.preventDefault();
  return Object.fromEntries([...new FormData(e.currentTarget)].map(([k, v]) => [k, typeof v === "string" && v.trim() ? v.trim() : undefined]));
}
