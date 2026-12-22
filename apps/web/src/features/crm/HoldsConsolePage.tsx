import React, { useState } from "react";
import { Badge, Button, EmptyState, Input } from "@tara/ui";
import { DataTable, dateTime, label, Notice, PageHeader, QueryView, useAction, useApi } from "../../components/CrmKit.js";
import { useAuth } from "../../context/AuthContext.js";

interface Hold {
  id: string;
  requesterName: string;
  requesterPhone: string;
  status: string;
  notes: string | null;
  expiresAt: string | null;
  createdAt: string;
  unit: { number: string; config: string; project: { name: string } } | null;
}

export function HoldsConsolePage() {
  const { can } = useAuth();
  const query = useApi<{ items: Hold[] }>("/api/holds");
  const [hours, setHours] = useState("24");
  const { run, pending, notice } = useAction();
  const review = (id: string, status: string, done: string) => run({ method: "PATCH", path: `/api/holds/${id}`, body: { status, holdHours: Number(hours) || 24 }, done });
  return (
    <div className="space-y-6">
      <PageHeader title="Unit holds" description="An approved hold reserves the unit and ends by itself when the time runs out.">
        {can("holds.manage") && <Input label="Hold for (hours)" type="number" min={1} max={168} value={hours} onChange={(e) => setHours(e.target.value)} />}
      </PageHeader>
      <Notice value={notice} />
      <QueryView query={query}>
        {({ items }) =>
          items.length === 0 ? (
            <EmptyState title="No hold requests" description="Requests appear here when a buyer asks to hold a unit on a project page." />
          ) : (
            <DataTable head={["Customer", "Unit", "Status", "Requested", "Ends", "Action"]}>
              {items.map((h) => (
                <tr key={h.id}>
                  <td>
                    <p className="font-bold">{h.requesterName}</p>
                    <p className="text-[12px] text-[#52635F]">{h.requesterPhone}</p>
                    {h.notes && <p className="text-[13px]">{h.notes}</p>}
                  </td>
                  <td>
                    {h.unit ? `${h.unit.number}, ${h.unit.config}` : "Unit removed"}
                    {h.unit && <p className="text-[12px] text-[#52635F]">{h.unit.project.name}</p>}
                  </td>
                  <td>
                    <Badge tone={h.status === "APPROVED" ? "teal" : h.status === "PENDING" ? "warm" : "neutral"}>{label(h.status)}</Badge>
                  </td>
                  <td className="whitespace-nowrap text-[13px]">{dateTime(h.createdAt)}</td>
                  <td className="whitespace-nowrap text-[13px]">{dateTime(h.expiresAt)}</td>
                  <td>
                    {can("holds.manage") && (
                      <div className="flex flex-wrap gap-2">
                        {h.status === "PENDING" && (
                          <>
                            <Button size="sm" disabled={pending} onClick={() => review(h.id, "APPROVED", "Hold approved. The unit is reserved.")}>
                              Approve
                            </Button>
                            <Button size="sm" variant="secondary" disabled={pending} onClick={() => review(h.id, "REJECTED", "Hold rejected.")}>
                              Reject
                            </Button>
                          </>
                        )}
                        {h.status === "APPROVED" && (
                          <Button size="sm" variant="secondary" disabled={pending} onClick={() => review(h.id, "RELEASED", "Unit released.")}>
                            Release unit
                          </Button>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </DataTable>
          )
        }
      </QueryView>
    </div>
  );
}
