import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Badge, Button, Dialog, EmptyState, Input, Select, Textarea } from "@tara/ui";
import { DataTable, dateTime, FormButtons, formValues, label, localInput, Notice, PageHeader, QueryView, useAction, useApi } from "../../components/CrmKit.js";
import { OwnerSelect, PlacePicker, placeName } from "../../components/pickers.js";
import { useAuth } from "../../context/AuthContext.js";

interface Visit {
  id: string;
  slotAt: string;
  status: string;
  notes: string | null;
  outcome: string | null;
  cancelReason: string | null;
  customerRating: number | null;
  ownerId: string | null;
  lead: { id: string; name: string; phone: string };
  project: { name: string } | null;
  listing: { title: string; referenceId: string } | null;
  owner: { name: string } | null;
}
const OPEN = ["REQUESTED", "SCHEDULED", "CONFIRMED", "RESCHEDULED"];
type Kind = "complete" | "reschedule" | "cancel" | "assign" | "place";
const TITLES: Record<Kind, string> = { complete: "Complete visit", reschedule: "Move visit", cancel: "Cancel visit", assign: "Assign executive", place: "Choose the place" };

export function SiteVisitsPage() {
  const query = useApi<{ items: Visit[] }>("/api/site-visits");
  const { can } = useAuth();
  const [view, setView] = useState<"open" | "past">("open");
  const [dialog, setDialog] = useState<{ kind: Kind; visit: Visit } | null>(null);
  const { run, pending, notice, setNotice, fields } = useAction();
  const patch = (id: string, body: object, done: string) => run({ method: "PATCH", path: `/api/site-visits/${id}`, body, done, then: () => setDialog(null) });
  const ask = (kind: Kind, visit: Visit) => {
    setNotice(null);
    setDialog({ kind, visit });
  };

  function submit(e: React.FormEvent<HTMLFormElement>) {
    const v = formValues(e);
    const { kind, visit } = dialog!;
    if (kind === "complete") {
      patch(visit.id, { status: "COMPLETED", outcome: v.outcome, feedback: v.feedback, executiveRemarks: v.executiveRemarks, ...(v.customerRating ? { customerRating: Number(v.customerRating) } : {}) }, "Visit completed. A follow-up was added for tomorrow.");
    } else if (kind === "reschedule") patch(visit.id, { status: "RESCHEDULED", slotAt: new Date(v.slotAt!).toISOString() }, "Visit moved.");
    else if (kind === "cancel") patch(visit.id, { status: "CANCELLED", cancelReason: v.cancelReason }, "Visit cancelled.");
    else if (kind === "place") patch(visit.id, { projectId: v.projectId, listingId: v.listingId }, "Place saved.");
    else patch(visit.id, { ownerId: v.ownerId }, "Executive assigned.");
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Site visits" description="Times are India time. Customers can confirm, move or cancel from their visit pass link.">
        <Select aria-label="Show" value={view} onChange={(e) => setView(e.target.value as "open" | "past")}>
          <option value="open">Open visits</option>
          <option value="past">Closed visits</option>
        </Select>
      </PageHeader>
      {!dialog && <Notice value={notice} />}
      <QueryView query={query}>
        {({ items }) => {
          const shown = items.filter((v) => OPEN.includes(v.status) === (view === "open"));
          return shown.length === 0 ? (
            <EmptyState title={view === "open" ? "No open visits" : "No closed visits"} description="Schedule a visit from any lead's page." />
          ) : (
            <DataTable head={["Lead", "Place", "Time", "Executive", "Status", "Action"]}>
              {shown.map((v) => (
                <tr key={v.id}>
                  <td>
                    <Link to={`/crm/leads/${v.lead.id}`} className="font-bold hover:underline">
                      {v.lead.name}
                    </Link>
                    <p className="text-[12px] text-muted">{v.lead.phone}</p>
                  </td>
                  <td>
                    {placeName(v)}
                    {v.listing && <p className="text-[12px] text-muted">{v.listing.referenceId}</p>}
                  </td>
                  <td className="whitespace-nowrap text-[13px]">
                    {dateTime(v.slotAt)}
                    {view === "open" && new Date(v.slotAt) < new Date() && <span className="block font-bold text-danger">Record the outcome</span>}
                  </td>
                  <td className="text-[13px]">{v.owner?.name ?? "Unassigned"}</td>
                  <td className="max-w-[260px]">
                    <Badge tone={v.status === "COMPLETED" || v.status === "CONFIRMED" ? "teal" : "warm"}>{label(v.status)}</Badge>
                    {(v.outcome || v.cancelReason) && <p className="mt-1 text-[13px] text-muted">{v.outcome || v.cancelReason}</p>}
                    {v.customerRating && <p className="text-[13px]">Rating: {v.customerRating} of 5</p>}
                  </td>
                  <td>
                    {view === "open" && (
                      <div className="flex flex-wrap gap-2">
                        {!v.project && !v.listing ? (
                          <Button size="sm" onClick={() => ask("place", v)}>
                            Choose place
                          </Button>
                        ) : v.status !== "CONFIRMED" && (
                          <Button size="sm" disabled={pending} onClick={() => patch(v.id, { status: "CONFIRMED" }, "Visit confirmed.")}>
                            Confirm
                          </Button>
                        )}
                        <Button size="sm" variant="secondary" onClick={() => ask("complete", v)}>
                          Complete
                        </Button>
                        <Button size="sm" variant="secondary" disabled={pending} onClick={() => patch(v.id, { status: "NO_SHOW" }, "Marked as no-show. A task to rebook was added.")}>
                          No-show
                        </Button>
                        <Button size="sm" variant="secondary" onClick={() => ask("reschedule", v)}>
                          Move
                        </Button>
                        {can("leads.assign") && (
                          <Button size="sm" variant="secondary" onClick={() => ask("assign", v)}>
                            Assign
                          </Button>
                        )}
                        <Button size="sm" variant="secondary" onClick={() => ask("cancel", v)}>
                          Cancel
                        </Button>
                        <Button
                          size="sm"
                          variant="text"
                          onClick={() => {
                            void navigator.clipboard?.writeText(`${window.location.origin}/visit-pass/${v.id}`);
                            setNotice({ ok: true, text: "Visit pass link copied. Send it to the customer." });
                          }}
                        >
                          Copy pass
                        </Button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </DataTable>
          );
        }}
      </QueryView>
      {dialog && (
        <Dialog open onClose={() => setDialog(null)} title={TITLES[dialog.kind]} description={`${dialog.visit.lead.name}, ${placeName(dialog.visit)}`}>
          <form className="space-y-4" onSubmit={submit}>
            <Notice value={notice} />
            {dialog.kind === "complete" && (
              <>
                <Textarea label="What happened?" name="outcome" required maxLength={500} error={fields.outcome} />
                <Textarea label="Customer feedback" name="feedback" maxLength={500} />
                <Select label="Customer rating" name="customerRating" defaultValue="">
                  <option value="">Not asked</option>
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>
                      {n} of 5
                    </option>
                  ))}
                </Select>
                <Textarea label="Your remarks" name="executiveRemarks" maxLength={500} />
              </>
            )}
            {dialog.kind === "reschedule" && (
              <Input label="New date and time" name="slotAt" type="datetime-local" required defaultValue={localInput(new Date(Date.now() + 86_400_000))} error={fields.slotAt} />
            )}
            {dialog.kind === "cancel" && <Input label="Why is it cancelled?" name="cancelReason" required maxLength={300} error={fields.cancelReason} />}
            {dialog.kind === "place" && <PlacePicker error={fields.projectId ?? fields.listingId} />}
            {dialog.kind === "assign" && <OwnerSelect label="Executive" name="ownerId" required blank="Choose" defaultValue={dialog.visit.ownerId ?? ""} />}
            <FormButtons onCancel={() => setDialog(null)} pending={pending} />
          </form>
        </Dialog>
      )}
    </div>
  );
}
