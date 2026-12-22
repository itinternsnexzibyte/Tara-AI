import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Badge, Button, Dialog, EmptyState, Input, Select } from "@tara/ui";
import { DataTable, dateTime, FormButtons, formValues, label, localInput, Notice, PageHeader, QueryView, useAction, useApi } from "../../components/CrmKit.js";

interface FollowUp {
  id: string;
  title: string;
  channel: string;
  dueAt: string;
  status: string;
  priority: string;
  automated: boolean;
  notes: string | null;
  outcome: string | null;
  lead: { id: string; name: string; phone: string };
  owner: { name: string } | null;
}

export function FollowUpsPage() {
  const [status, setStatus] = useState("PENDING");
  const query = useApi<{ items: FollowUp[] }>(`/api/follow-ups?status=${status}`);
  const { run, pending, notice } = useAction();
  const [dialog, setDialog] = useState<{ kind: "done" | "move"; item: FollowUp } | null>(null);
  const patch = (id: string, body: object, done: string) => run({ method: "PATCH", path: `/api/follow-ups/${id}`, body, done, then: () => setDialog(null) });
  return (
    <div className="space-y-6">
      <PageHeader title="Follow-ups" description="Automatic steps stop by themselves when the customer replies, opts out, buys or is lost.">
        <Select aria-label="Show" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="PENDING">To do</option>
          <option value="COMPLETED">Done</option>
          <option value="CANCELLED">Stopped</option>
          <option value="ALL">All</option>
        </Select>
      </PageHeader>
      <Notice value={notice} />
      <QueryView query={query}>
        {({ items }) =>
          items.length === 0 ? (
            <EmptyState title={status === "PENDING" ? "All caught up" : "Nothing here"} description="New enquiries get follow-ups automatically. You can also add one from a lead's page." />
          ) : (
            <DataTable head={["Task", "Lead", "Due", "Owner", "Status", "Action"]}>
              {items.map((f) => {
                const overdue = f.status === "PENDING" && new Date(f.dueAt) < new Date();
                return (
                  <tr key={f.id}>
                    <td className="max-w-[340px]">
                      <p className="font-medium text-[#0A302C]">{f.title}</p>
                      <p className="text-[12px] text-[#52635F]">
                        {f.automated ? "Automatic" : label(f.channel)}
                        {["HIGH", "URGENT"].includes(f.priority) && ` • ${label(f.priority)} priority`}
                      </p>
                      {(f.outcome || f.notes) && <p className="text-[13px] text-[#52635F]">{f.outcome || f.notes}</p>}
                    </td>
                    <td>
                      <Link to={`/crm/leads/${f.lead.id}`} className="font-bold text-[#0F4C45] hover:underline">
                        {f.lead.name}
                      </Link>
                      <p className="text-[12px] text-[#52635F]">{f.lead.phone}</p>
                    </td>
                    <td className={`whitespace-nowrap text-[13px] ${overdue ? "font-bold text-[#B23A32]" : ""}`}>
                      {dateTime(f.dueAt)}
                      {overdue && <span className="block">Overdue</span>}
                    </td>
                    <td className="text-[13px]">{f.owner?.name ?? "Unassigned"}</td>
                    <td>
                      <Badge tone={f.status === "COMPLETED" ? "teal" : "warm"}>{label(f.status)}</Badge>
                    </td>
                    <td>
                      {f.status === "PENDING" && (
                        <div className="flex flex-wrap gap-2">
                          <Button size="sm" onClick={() => setDialog({ kind: "done", item: f })}>
                            Done
                          </Button>
                          <Button size="sm" variant="secondary" onClick={() => setDialog({ kind: "move", item: f })}>
                            Move
                          </Button>
                          <Button size="sm" variant="secondary" onClick={() => patch(f.id, { status: "CANCELLED", outcome: "Cancelled by staff" }, "Follow-up cancelled.")}>
                            Cancel
                          </Button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </DataTable>
          )
        }
      </QueryView>
      <Dialog open={Boolean(dialog)} onClose={() => setDialog(null)} title={dialog?.kind === "done" ? "Complete follow-up" : "Move follow-up"} description={dialog?.item.title}>
        <form
          onSubmit={(e) => {
            const v = formValues(e);
            if (dialog!.kind === "done") patch(dialog!.item.id, { status: "COMPLETED", outcome: v.outcome }, "Follow-up completed.");
            else patch(dialog!.item.id, { dueAt: new Date(v.dueAt!).toISOString() }, "Follow-up moved.");
          }}
        >
          {dialog?.kind === "done" ? (
            <Input label="What happened?" name="outcome" required maxLength={500} />
          ) : (
            <Input label="New date and time" name="dueAt" type="datetime-local" required defaultValue={localInput(new Date(Date.now() + 86_400_000))} />
          )}
          <FormButtons onCancel={() => setDialog(null)} pending={pending} />
        </form>
      </Dialog>
    </div>
  );
}
