import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Badge, Button, Dialog, EmptyState } from "@tara/ui";
import { DataTable, dateTime, label, PageHeader, QueryView, useApi } from "../../components/CrmKit.js";

interface Call {
  id: string;
  direction: string;
  language: string;
  status: string;
  outcome: string | null;
  summary: string | null;
  transcript: string | null;
  recordingUrl: string | null;
  durationSec: number | null;
  qualificationJson: string | null;
  createdAt: string;
  lead: { id: string; name: string; phone: string };
}
const length = (s: number | null) => (s ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}` : "—");

export function CallsPage() {
  const query = useApi<{ items: Call[] }>("/api/calls");
  const [open, setOpen] = useState<Call | null>(null);
  const facts = Object.entries(JSON.parse(open?.qualificationJson || "{}") as Record<string, unknown>).filter(([, v]) => typeof v === "string" && v);
  return (
    <div className="space-y-6">
      <PageHeader title="Calls" description="AI calls with their transcript, summary and what Tara learned." />
      <QueryView query={query}>
        {({ items }) =>
          items.length === 0 ? (
            <EmptyState title="No calls yet" description="Start an AI call from a lead's page." />
          ) : (
            <DataTable head={["Lead", "Direction", "Status", "Length", "Result", "Time", "Details"]}>
              {items.map((c) => (
                <tr key={c.id}>
                  <td className="font-bold">
                    <Link to={`/crm/leads/${c.lead.id}`} className="hover:underline">
                      {c.lead.name}
                    </Link>
                  </td>
                  <td>{label(c.direction)}</td>
                  <td>
                    <Badge tone={c.status === "COMPLETED" ? "teal" : "warm"}>{label(c.status)}</Badge>
                  </td>
                  <td>{length(c.durationSec)}</td>
                  <td className="max-w-[280px] text-[13px] text-[#52635F]">{c.summary || c.outcome || "—"}</td>
                  <td className="whitespace-nowrap text-[13px]">{dateTime(c.createdAt)}</td>
                  <td>
                    {c.transcript || c.recordingUrl || c.summary ? (
                      <Button size="sm" variant="secondary" onClick={() => setOpen(c)}>
                        View
                      </Button>
                    ) : (
                      <span className="text-[13px] text-[#52635F]">None</span>
                    )}
                  </td>
                </tr>
              ))}
            </DataTable>
          )
        }
      </QueryView>
      <Dialog open={Boolean(open)} onClose={() => setOpen(null)} title={`Call with ${open?.lead.name ?? ""}`} description={open ? dateTime(open.createdAt) : ""} maxWidthClass="max-w-2xl">
        <div className="space-y-4 text-[14px]">
          {open?.summary && <p>{open.summary}</p>}
          {facts.length > 0 && (
            <dl className="grid gap-2 sm:grid-cols-2">
              {facts.map(([k, v]) => (
                <div key={k}>
                  <dt className="text-[13px] text-[#52635F]">{label(k)}</dt>
                  <dd className="font-semibold">{String(v)}</dd>
                </div>
              ))}
            </dl>
          )}
          {open?.recordingUrl && <audio controls src={open.recordingUrl} className="w-full" aria-label="Call recording" />}
          {open?.transcript && <pre className="max-h-80 overflow-y-auto whitespace-pre-wrap rounded-[8px] bg-[#F6F7F4] p-4 font-sans">{open.transcript}</pre>}
        </div>
      </Dialog>
    </div>
  );
}
