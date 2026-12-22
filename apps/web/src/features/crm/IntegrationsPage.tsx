import React, { useState } from "react";
import { Badge, Button, Card, EmptyState, Select } from "@tara/ui";
import { DataTable, dateTime, label, Notice, PageHeader, QueryView, useAction, useApi } from "../../components/CrmKit.js";
import { useAuth } from "../../context/AuthContext.js";

interface Integration {
  id: string;
  name: string;
  category: string;
  configured: boolean;
  status: string;
  note?: string;
}

export function IntegrationsPage() {
  const { can } = useAuth();
  const manage = can("integrations.manage");
  const query = useApi<{ items: Integration[] }>("/api/integrations");
  const [status, setStatus] = useState("");
  const events = useApi<{ items: Array<{ id: string; provider: string; providerEventId: string; status: string; error: string | null; createdAt: string }> }>(`/api/webhook-events?status=${status}`);
  const { run, pending, notice, setNotice } = useAction();
  return (
    <div className="space-y-6">
      <PageHeader title="Integrations" description="Keys are set on the server, never here. A service that is not connected never pretends to work.">
        {manage && (
          <Button
            variant="secondary"
            loading={pending}
            onClick={() =>
              run({
                method: "POST",
                path: "/api/integrations/test-llm",
                then: (r: { ok: boolean; model?: string; message?: string }) => setNotice({ ok: r.ok, text: r.ok ? `The AI model answered (${r.model}).` : (r.message ?? "The AI model did not answer.") }),
              })
            }
          >
            Test AI model
          </Button>
        )}
      </PageHeader>
      <Notice value={notice} />
      <QueryView query={query}>
        {({ items }) => (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((i) => (
              <Card key={i.id} padding="sm" className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-bold">{i.name}</p>
                  <Badge tone={i.configured ? "teal" : "warm"}>{i.configured ? "Connected" : "Not connected"}</Badge>
                </div>
                <p className="text-[13px] text-[#52635F]">{i.category}</p>
                {i.note && <p className="break-words text-[13px]">{i.note}</p>}
              </Card>
            ))}
          </div>
        )}
      </QueryView>
      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-[18px] font-bold">Messages received from other services</h2>
          <Select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All</option>
            {["PROCESSED", "FAILED", "IGNORED", "RECEIVED"].map((s) => (
              <option key={s} value={s}>
                {label(s)}
              </option>
            ))}
          </Select>
        </div>
        <QueryView query={events}>
          {({ items }) =>
            items.length === 0 ? (
              <EmptyState title="Nothing received" description="Ad leads, WhatsApp replies and call results are listed here." />
            ) : (
              <DataTable head={["Service", "Status", "Received", "Problem", "Action"]}>
                {items.map((e) => (
                  <tr key={e.id}>
                    <td className="font-bold">{label(e.provider.toUpperCase())}</td>
                    <td>
                      <Badge tone={e.status === "PROCESSED" ? "teal" : e.status === "FAILED" ? "danger" : "neutral"}>{label(e.status)}</Badge>
                    </td>
                    <td className="whitespace-nowrap text-[13px]">{dateTime(e.createdAt)}</td>
                    <td className="max-w-[320px] break-words text-[13px]">{e.error ?? "—"}</td>
                    <td>
                      {manage && e.status !== "PROCESSED" && (
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={pending}
                          onClick={() =>
                            run({
                              method: "POST",
                              path: `/api/webhook-events/${e.id}/replay`,
                              then: (r: { status: string; error: string | null }) => setNotice({ ok: r.status !== "FAILED", text: r.error ?? `Result: ${label(r.status).toLowerCase()}.` }),
                            })
                          }
                        >
                          Try again
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </DataTable>
            )
          }
        </QueryView>
      </section>
    </div>
  );
}
