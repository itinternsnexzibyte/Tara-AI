import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Plus } from "lucide-react";
import { formatPriceInr, lakhsToPaise } from "@tara/shared";
import { Badge, Button, Dialog, EmptyState, Input, Select } from "@tara/ui";
import { DataTable, dateTime, FormButtons, formValues, label, money, Notice, PageHeader, QueryView, useAction, useApi } from "../../components/CrmKit.js";
import { LeadPicker, ProjectSelect, type LeadOption } from "../../components/pickers.js";
import { useAuth } from "../../context/AuthContext.js";

interface Sale {
  id: string;
  amountPaise: number;
  status: string;
  closedAt: string;
  cancelReason: string | null;
  lead: { id: string; name: string } | null;
  project: { name: string } | null;
  unit: { number: string; config: string } | null;
  executive: { name: string } | null;
}
interface Unit {
  id: string;
  number: string;
  config: string;
  pricePaise: number;
  status: string;
}

function RecordSaleDialog({ onClose }: { onClose: (text?: string) => void }) {
  const [lead, setLead] = useState<LeadOption | null>(null);
  const [projectId, setProjectId] = useState("");
  const [amount, setAmount] = useState("");
  const [unitId, setUnitId] = useState("");
  const project = useApi<{ project: { units: Unit[] } }>(`/api/projects/${projectId}`, Boolean(projectId)).data?.project;
  const units = project?.units.filter((u) => ["AVAILABLE", "RESERVED"].includes(u.status)) ?? [];
  const { run, pending, notice } = useAction();
  return (
    <Dialog open onClose={() => onClose()} title="Record a sale" maxWidthClass="max-w-2xl">
      <form
        className="space-y-4"
        onSubmit={(e) =>
          run({
            method: "POST",
            path: "/api/sales",
            body: { ...formValues(e), leadId: lead?.id, projectId, unitId: unitId || undefined, amountPaise: Math.round(lakhsToPaise(Number(amount))) },
            then: () => onClose("Sale recorded. The lead is now converted."),
          })
        }
      >
        <Notice value={notice} />
        <LeadPicker
          value={lead}
          onPick={(l) => {
            setLead(l);
            if (l?.projectId) {
              setProjectId(l.projectId);
              setUnitId("");
            }
          }}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <ProjectSelect
            required
            blank="Choose a project"
            value={projectId}
            onChange={(e) => {
              setProjectId(e.target.value);
              setUnitId("");
            }}
          />
          <Select
            label="Unit"
            value={unitId}
            disabled={!projectId}
            onChange={(e) => {
              setUnitId(e.target.value);
              const unit = units.find((u) => u.id === e.target.value);
              if (unit) setAmount(String(unit.pricePaise / 1e7));
            }}
          >
            <option value="">Not decided yet</option>
            {units.map((u) => (
              <option key={u.id} value={u.id}>
                {u.number} • {u.config} • {formatPriceInr(u.pricePaise)}
                {u.status === "RESERVED" ? " (on hold)" : ""}
              </option>
            ))}
          </Select>
          <Input label="Sale value (₹ lakh)" type="number" required min={0.01} step="any" value={amount} onChange={(e) => setAmount(e.target.value)} />
          <Select label="Status" name="status">
            <option value="BOOKED">Booked</option>
            <option value="SOLD">Sold</option>
          </Select>
        </div>
        <Input label="Notes" name="notes" maxLength={500} />
        <FormButtons onCancel={() => onClose()} pending={pending} submit="Record sale" />
      </form>
    </Dialog>
  );
}

export function SalesPage() {
  const { can } = useAuth();
  const query = useApi<{ items: Sale[]; totalRevenuePaise: number }>("/api/sales");
  const { run, pending, notice, setNotice } = useAction();
  const [dialog, setDialog] = useState<"new" | Sale | null>(null);
  const cancelling = dialog && dialog !== "new" ? dialog : null;
  return (
    <div className="space-y-6">
      <PageHeader title="Sales" description={query.data ? `Total, without cancelled sales: ${money(query.data.totalRevenuePaise)}` : undefined}>
        {can("sales.record") && (
          <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setDialog("new")}>
            Record sale
          </Button>
        )}
      </PageHeader>
      <Notice value={notice} />
      <QueryView query={query}>
        {({ items }) =>
          items.length === 0 ? (
            <EmptyState title="No sales yet" description="Recording a sale converts the lead and takes the unit off the market." />
          ) : (
            <DataTable head={["Buyer", "Property", "Value", "Status", "Executive", "Date", "Action"]}>
              {items.map((s) => (
                <tr key={s.id}>
                  <td className="font-bold">{s.lead ? <Link to={`/crm/leads/${s.lead.id}`} className="hover:underline">{s.lead.name}</Link> : "—"}</td>
                  <td>
                    {s.project?.name ?? "—"}
                    {s.unit && <p className="text-[12px] text-[#52635F]">{`${s.unit.number}, ${s.unit.config}`}</p>}
                  </td>
                  <td className="font-bold">{formatPriceInr(s.amountPaise)}</td>
                  <td>
                    <Badge tone={s.status === "CANCELLED" ? "danger" : "teal"}>{label(s.status)}</Badge>
                    {s.cancelReason && <p className="mt-1 text-[13px] text-[#52635F]">{s.cancelReason}</p>}
                  </td>
                  <td>{s.executive?.name ?? "—"}</td>
                  <td className="whitespace-nowrap text-[13px]">{dateTime(s.closedAt)}</td>
                  <td>
                    {can("sales.cancel") && s.status !== "CANCELLED" && (
                      <div className="flex flex-wrap gap-2">
                        {s.status === "BOOKED" && (
                          <Button size="sm" disabled={pending} onClick={() => run({ method: "PATCH", path: `/api/sales/${s.id}`, body: { status: "SOLD" }, done: "Marked as sold." })}>
                            Mark sold
                          </Button>
                        )}
                        <Button size="sm" variant="secondary" onClick={() => setDialog(s)}>
                          Cancel
                        </Button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </DataTable>
          )
        }
      </QueryView>
      {dialog === "new" && (
        <RecordSaleDialog
          onClose={(text) => {
            setDialog(null);
            if (text) setNotice({ ok: true, text });
          }}
        />
      )}
      {cancelling && (
        <Dialog open onClose={() => setDialog(null)} title="Cancel this sale" description="The unit becomes available again and the lead goes back to negotiation.">
          <form
            onSubmit={(e) =>
              run({ method: "PATCH", path: `/api/sales/${cancelling.id}`, body: { status: "CANCELLED", ...formValues(e) }, done: "Sale cancelled.", then: () => setDialog(null) })
            }
          >
            <Input label="Why was it cancelled?" name="cancelReason" required maxLength={300} />
            <FormButtons onCancel={() => setDialog(null)} pending={pending} submit="Cancel sale" />
          </form>
        </Dialog>
      )}
    </div>
  );
}
