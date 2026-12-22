import React, { useState } from "react";
import { Badge, Button, Dialog, Input, Select } from "@tara/ui";
import { CheckField, DataTable, errorText, Notice, type NoticeValue, useAction } from "../../components/CrmKit.js";
import { apiFetch, fileToBase64 } from "../../lib/api.js";

const FIELDS = [
  ["name", "Name"], ["phone", "Phone"], ["email", "Email"], ["preferredLocation", "Location"], ["configuration", "Configuration"],
  ["budgetText", "Budget"], ["timeline", "Timeline"], ["source", "Source"], ["projectName", "Project"], ["notes", "Notes"],
] as const;

interface Parsed {
  headers: string[];
  mapping: Record<string, string>;
  rows: string[][];
}
interface Result {
  created: number;
  merged: number;
  invalid: number;
  results: Array<{ rowIndex: number; name: string; phone: string; status: "VALID" | "DUPLICATE_MERGE" | "INVALID"; error?: string }>;
}

/** Choose a file, match its columns, check every row, then import. */
export function ImportLeadsDialog({ onClose }: { onClose: () => void }) {
  const [file, setFile] = useState<{ name: string; data: Parsed } | null>(null);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [consent, setConsent] = useState(false);
  const [preview, setPreview] = useState<Result | null>(null);
  const [done, setDone] = useState<Result | null>(null);
  const [reading, setReading] = useState(false);
  const [fileError, setFileError] = useState<NoticeValue | null>(null);
  const { run, pending, notice } = useAction();

  async function choose(chosen: File | undefined) {
    if (!chosen) return;
    setReading(true);
    setFileError(null);
    setPreview(null);
    try {
      const data = await apiFetch<Parsed>("/api/leads/import/parse", {
        method: "POST",
        body: JSON.stringify({ filename: chosen.name, base64Data: await fileToBase64(chosen) }),
      });
      setFile({ name: chosen.name, data });
      setMapping(data.mapping);
    } catch (err) {
      setFile(null);
      setFileError({ ok: false, text: errorText(err) });
    } finally {
      setReading(false);
    }
  }

  function send(mode: "preview" | "commit") {
    if (!file) return;
    const { headers, rows } = file.data;
    const columns = Object.entries(mapping).filter(([, h]) => h).map(([field, h]) => [field, headers.indexOf(h)] as const);
    run({
      method: "POST",
      path: "/api/leads/import",
      body: { mode, filename: file.name, consentConfirmed: consent, rows: rows.map((r) => Object.fromEntries(columns.map(([field, i]) => [field, r[i] ?? ""]))) },
      then: (r: Result) => (mode === "preview" ? setPreview(r) : setDone(r)),
    });
  }

  if (done) {
    return (
      <Dialog open onClose={onClose} title="Import finished">
        <p className="text-[14px]">
          {done.created} created, {done.merged} added to existing leads, {done.invalid} skipped.
        </p>
        <Problems result={done} />
        <Button className="mt-4" onClick={onClose}>
          Done
        </Button>
      </Dialog>
    );
  }
  const problems = preview?.invalid ?? 0;
  return (
    <Dialog open onClose={onClose} title="Import leads" description="CSV or Excel (.xlsx), up to 2,000 rows, with column names in the first row." maxWidthClass="max-w-3xl">
      <div className="space-y-4">
        <Notice value={fileError ?? notice} />
        <Input label="File" type="file" accept=".csv,.xlsx" disabled={reading} className="py-2" onChange={(e) => void choose(e.target.files?.[0])} />
        {file && (
          <>
            <fieldset className="grid gap-3 sm:grid-cols-3">
              <legend className="mb-2 text-[14px] font-bold">Match your columns ({file.data.rows.length} rows)</legend>
              {FIELDS.map(([key, text]) => (
                <Select
                  key={key}
                  label={text + (key === "name" || key === "phone" ? " (required)" : "")}
                  value={mapping[key] ?? ""}
                  onChange={(e) => {
                    setMapping({ ...mapping, [key]: e.target.value });
                    setPreview(null);
                  }}
                >
                  <option value="">Not in file</option>
                  {file.data.headers.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </Select>
              ))}
            </fieldset>
            <CheckField
              checked={consent}
              onChange={setConsent}
              text="Every person in this file agreed to be contacted by us. If you are not sure, leave this off: the leads are saved, but cannot be messaged or called until consent is recorded."
            />
            {preview && (
              <div className="space-y-3">
                <p role="status" className="rounded-[8px] bg-[#DDE8E2]/70 px-3.5 py-2.5 text-[14px]">
                  {preview.results.length - problems} rows are ready, {problems} have a problem and will be skipped.
                </p>
                <Problems result={preview} />
              </div>
            )}
            <div className="flex justify-end gap-2">
              <Button variant="secondary" loading={pending} disabled={!mapping.name || !mapping.phone} onClick={() => send("preview")}>
                Check rows
              </Button>
              <Button loading={pending} disabled={!preview || problems === preview.results.length} onClick={() => send("commit")}>
                Import {preview ? preview.results.length - problems : ""} leads
              </Button>
            </div>
          </>
        )}
      </div>
    </Dialog>
  );
}

function Problems({ result }: { result: Result }) {
  const rows = result.results.filter((r) => r.status !== "VALID").slice(0, 50);
  if (rows.length === 0) return null;
  return (
    <div className="max-h-64 overflow-y-auto">
      <DataTable head={["Row", "Name", "Phone", "Result"]}>
        {rows.map((r) => (
          <tr key={r.rowIndex}>
            <td>{r.rowIndex}</td>
            <td>{r.name || "—"}</td>
            <td>{r.phone || "—"}</td>
            <td>{r.status === "INVALID" ? <span className="text-[#B23A32]">{r.error}</span> : <Badge tone="warm">Adds to existing lead</Badge>}</td>
          </tr>
        ))}
      </DataTable>
    </div>
  );
}
