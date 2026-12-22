import React from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { LEAD_STAGE_LABELS, type LeadStage } from "@tara/shared";
import { Button, Card, EmptyState } from "@tara/ui";
import { dateTime, label, Notice, PageHeader, QueryView, useAction, useApi } from "../../components/CrmKit.js";

interface Side {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  stage: LeadStage;
  source: string;
  budgetText: string | null;
  createdAt: string;
  project: { name: string } | null;
  owner: { name: string } | null;
}

export function DuplicatesPage() {
  const query = useApi<{ items: Array<{ id: string; reason: string; a: Side; b: Side }> }>("/api/leads/duplicates");
  const { run, pending, notice } = useAction();
  return (
    <div className="space-y-6">
      <Link to="/crm/leads" className="inline-flex items-center gap-1.5 text-[14px] font-medium text-[#0F4C45] hover:underline">
        <ArrowLeft className="h-4 w-4" /> Back to leads
      </Link>
      <PageHeader title="Possible duplicates" description="Merging moves the other lead's history, follow-ups and visits into the one you keep, and archives the other. It cannot be undone.">
        <Button
          variant="secondary"
          loading={pending}
          onClick={() => run({ method: "POST", path: "/api/leads/duplicates/scan", done: (r: { found: number }) => `${r.found} new possible duplicates found.` })}
        >
          Check all leads
        </Button>
      </PageHeader>
      <Notice value={notice} />
      <QueryView query={query}>
        {({ items }) =>
          items.length === 0 ? (
            <EmptyState title="No duplicates to review" description="New matches appear here when someone enquires again with the same phone or email." />
          ) : (
            <div className="space-y-4">
              {items.map((pair) => (
                <Card key={pair.id} className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[14px] font-bold">{pair.reason}</p>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={pending}
                      onClick={() => run({ method: "POST", path: `/api/leads/duplicates/${pair.id}/dismiss`, done: "Kept as separate leads." })}
                    >
                      Not a duplicate
                    </Button>
                  </div>
                  <div className="grid gap-4 md:grid-cols-2">
                    {[pair.a, pair.b].map((l) => (
                      <div key={l.id} className="space-y-1 rounded-[10px] border border-[#D5DDD9] p-4 text-[14px]">
                        <Link to={`/crm/leads/${l.id}`} className="font-bold text-[#0A302C] hover:underline">
                          {l.name}
                        </Link>
                        <p>
                          {l.phone}
                          {l.email ? ` • ${l.email}` : ""}
                        </p>
                        <p className="text-[#52635F]">
                          {l.project?.name ?? "No project"} • {LEAD_STAGE_LABELS[l.stage]} • {l.budgetText ?? "Budget not shared"}
                        </p>
                        <p className="text-[13px] text-[#52635F]">
                          {label(l.source)} • {l.owner?.name ?? "Unassigned"} • {dateTime(l.createdAt)}
                        </p>
                        <Button
                          size="sm"
                          className="mt-2"
                          disabled={pending}
                          onClick={() =>
                            window.confirm(`Keep ${l.name} and merge the other lead into it? This cannot be undone.`) &&
                            run({ method: "POST", path: `/api/leads/duplicates/${pair.id}/merge`, body: { keepLeadId: l.id }, done: "Leads merged." })
                          }
                        >
                          Keep this one
                        </Button>
                      </div>
                    ))}
                  </div>
                </Card>
              ))}
            </div>
          )
        }
      </QueryView>
    </div>
  );
}
