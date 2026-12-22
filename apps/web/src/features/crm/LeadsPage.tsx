import React, { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Copy, Download, Plus, Save, Trash2, Upload } from "lucide-react";
import { getLeadTemperature, LEAD_SOURCES, LEAD_STAGE_LABELS, LEAD_STAGES, PROPERTY_TYPES, type LeadStage } from "@tara/shared";
import { Badge, Button, Card, Dialog, EmptyState, Input, Select, Textarea } from "@tara/ui";
import { DataTable, errorText, FormButtons, formValues, label, Notice, PageHeader, QueryView, useAction, useApi } from "../../components/CrmKit.js";
import { OwnerSelect, ProjectSelect } from "../../components/pickers.js";
import { useAuth } from "../../context/AuthContext.js";
import { downloadFile } from "../../lib/api.js";
import { ImportLeadsDialog } from "./ImportLeadsDialog.js";

interface LeadRow {
  id: string;
  name: string;
  phone: string;
  source: string;
  stage: LeadStage;
  score: number;
  optedOut: boolean;
  preferredLocation: string | null;
  configuration: string | null;
  budgetText: string | null;
  owner: { name: string } | null;
  project: { name: string } | null;
}
interface SavedView {
  id: string;
  name: string;
  filtersJson: string;
}

function AddLeadDialog({ onClose }: { onClose: () => void }) {
  const { run, pending, notice, fields } = useAction();
  const { can } = useAuth();
  const [consent, setConsent] = useState(false);
  const [result, setResult] = useState<{ merged: boolean; lead: { id: string; name: string } } | null>(null);
  if (result) {
    return (
      <Dialog open onClose={onClose} title={result.merged ? "Added to an existing lead" : "Lead added"}>
        <p className="text-[14px] text-[#52635F]">
          {result.merged
            ? "This phone number already had a lead for the project, so the new details were added to it."
            : "Follow-ups have been planned and an executive was assigned."}
        </p>
        <Link to={`/crm/leads/${result.lead.id}`} className="mt-4 inline-block font-bold text-[#0F4C45] hover:underline">
          Open {result.lead.name}
        </Link>
      </Dialog>
    );
  }
  return (
    <Dialog open onClose={onClose} title="Add lead" maxWidthClass="max-w-2xl">
      <form
        className="space-y-4"
        onSubmit={(e) => run({ method: "POST", path: "/api/leads", body: { ...formValues(e), consentGranted: consent }, then: (r) => setResult(r) })}
      >
        <Notice value={notice} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Name" name="name" required minLength={2} error={fields.name} />
          <Input label="Mobile number" name="phone" type="tel" required error={fields.phone} />
          <Input label="Email" name="email" type="email" error={fields.email} />
          <Select label="Source" name="source" defaultValue="MANUAL">
            {LEAD_SOURCES.map((s) => (
              <option key={s} value={s}>
                {label(s)}
              </option>
            ))}
          </Select>
          <ProjectSelect name="projectId" />
          <Input label="Preferred location" name="preferredLocation" />
          <Select label="Property type" name="propertyType" defaultValue="">
            <option value="">Not known</option>
            {PROPERTY_TYPES.map((t) => (
              <option key={t} value={t}>
                {label(t)}
              </option>
            ))}
          </Select>
          <Input label="Configuration" name="configuration" placeholder="3 BHK" />
          <Input label="Budget" name="budgetText" placeholder="₹60–80 lakh" />
          <Input label="Purchase timeline" name="timeline" placeholder="Within 3 months" />
          <Input label="Best time to contact" name="preferredContactTime" placeholder="After 6 pm" />
          {can("leads.assign") && <OwnerSelect name="ownerId" blank="Assign automatically" />}
        </div>
        <Textarea label="Notes" name="notes" />
        <CheckConsent checked={consent} onChange={setConsent} />
        <FormButtons onCancel={onClose} pending={pending} submit="Add lead" />
      </form>
    </Dialog>
  );
}

function CheckConsent({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-start gap-2.5 text-[14px]">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#0F4C45]" />
      <span>The customer agreed to be contacted by phone, WhatsApp, SMS and email. Without this, nobody can message or call them from the CRM.</span>
    </label>
  );
}

const FILTERS = ["search", "stage", "source", "temperature", "priority", "projectId", "ownerId", "campaignId", "from", "to", "archived"] as const;

export function LeadsPage() {
  const { can } = useAuth();
  const [params, setParams] = useSearchParams();
  const [dialog, setDialog] = useState<"add" | "import" | "view" | null>(null);
  const page = Number(params.get("page")) || 1;
  const get = (k: (typeof FILTERS)[number]) => params.get(k) ?? "";
  const filters = new URLSearchParams(FILTERS.flatMap((k) => (get(k) && get(k) !== "ALL" ? [[k, get(k)]] : [])));
  const active = [...filters.keys()].length > 0;

  const query = useApi<{ items: LeadRow[]; pagination: { total: number; pages: number } }>(`/api/leads?${filters}&page=${page}&limit=25`);
  const views = useApi<{ items: SavedView[] }>("/api/saved-views").data?.items ?? [];
  const { run, pending, notice, setNotice } = useAction();

  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== "page") next.delete("page");
    setParams(next, { replace: true });
  };
  const exportAs = (format: "csv" | "xlsx") =>
    downloadFile(`/api/reports/export?format=${format}&${filters}`, `leads.${format}`).catch((err) => setNotice({ ok: false, text: errorText(err) }));

  return (
    <div className="space-y-6">
      <PageHeader title="Leads" description={query.data ? `${query.data.pagination.total} leads visible for your role` : "Loading leads…"}>
        {can("leads.merge") && (
          <Link to="/crm/leads/duplicates" className="inline-flex h-11 items-center gap-2 rounded-[8px] border border-[#D0D1DB] bg-white px-5 text-[14px] font-bold hover:bg-[#E6E6E6]">
            <Copy className="h-4 w-4" /> Duplicates
          </Link>
        )}
        {can("leads.export") && (
          <>
            <Button variant="secondary" leftIcon={<Download className="h-4 w-4" />} onClick={() => void exportAs("xlsx")}>
              Excel
            </Button>
            <Button variant="secondary" leftIcon={<Download className="h-4 w-4" />} onClick={() => void exportAs("csv")}>
              CSV
            </Button>
          </>
        )}
        {can("leads.import") && (
          <Button variant="secondary" leftIcon={<Upload className="h-4 w-4" />} onClick={() => setDialog("import")}>
            Import leads
          </Button>
        )}
        {can("leads.create") && (
          <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setDialog("add")}>
            Add lead
          </Button>
        )}
      </PageHeader>
      <Notice value={notice} />

      {views.length > 0 && (
        <div className="flex flex-wrap items-center gap-2" aria-label="Saved views">
          {views.map((v) => (
            <span key={v.id} className="inline-flex items-center rounded-full border border-[#D0D1DB] bg-white">
              <button type="button" onClick={() => setParams(new URLSearchParams(JSON.parse(v.filtersJson) as Record<string, string>))} className="py-2 pl-4 pr-1 text-[13px] font-medium hover:underline">
                {v.name}
              </button>
              <button
                type="button"
                aria-label={`Delete view ${v.name}`}
                onClick={() => run({ method: "DELETE", path: `/api/saved-views/${v.id}`, done: "View deleted." })}
                className="flex h-9 w-9 items-center justify-center rounded-full text-[#52635F] hover:text-[#B23A32]"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </span>
          ))}
        </div>
      )}

      <Card padding="sm">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Input label="Search" placeholder="Name, phone, location" value={get("search")} onChange={(e) => set("search", e.target.value)} />
          <Select label="Stage" value={get("stage")} onChange={(e) => set("stage", e.target.value)}>
            <option value="">All stages</option>
            {LEAD_STAGES.map((s) => (
              <option key={s} value={s}>
                {LEAD_STAGE_LABELS[s]}
              </option>
            ))}
          </Select>
          <Select label="Source" value={get("source")} onChange={(e) => set("source", e.target.value)}>
            <option value="">All sources</option>
            {LEAD_SOURCES.map((s) => (
              <option key={s} value={s}>
                {label(s)}
              </option>
            ))}
          </Select>
          <Select label="Temperature" value={get("temperature")} onChange={(e) => set("temperature", e.target.value)}>
            <option value="">All</option>
            {["Hot", "Warm", "Cold"].map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </Select>
          <ProjectSelect blank="All projects" value={get("projectId")} onChange={(e) => set("projectId", e.target.value)} />
          <OwnerSelect blank="All owners" value={get("ownerId")} onChange={(e) => set("ownerId", e.target.value)} />
          <Input label="Created from" type="date" value={get("from")} onChange={(e) => set("from", e.target.value)} />
          <Input label="Created to" type="date" value={get("to")} onChange={(e) => set("to", e.target.value)} />
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" aria-pressed={get("archived") === "true"} onClick={() => set("archived", get("archived") === "true" ? "" : "true")}>
            {get("archived") === "true" ? "Show active leads" : "Show archived"}
          </Button>
          {active && (
            <>
              <Button size="sm" variant="secondary" onClick={() => setParams({})}>
                Clear filters
              </Button>
              <Button size="sm" variant="secondary" leftIcon={<Save className="h-3.5 w-3.5" />} onClick={() => setDialog("view")}>
                Save view
              </Button>
            </>
          )}
        </div>
      </Card>

      <QueryView query={query}>
        {({ items, pagination }) =>
          items.length === 0 ? (
            <EmptyState
              title={active ? "No leads match your filters" : "No leads yet"}
              description={active ? "Clear the filters to see all your leads." : "Leads arrive from the website, ads and WhatsApp, or you can add one here."}
              {...(active ? { actionLabel: "Clear filters", onAction: () => setParams({}) } : {})}
            />
          ) : (
            <>
              <DataTable head={["Lead", "Requirements", "Stage", "Score", "Source", "Owner"]}>
                {items.map((lead) => {
                  const temp = getLeadTemperature(lead.score);
                  return (
                    <tr key={lead.id} className="hover:bg-[#F6F7F4]/60">
                      <td>
                        <Link to={`/crm/leads/${lead.id}`} className="font-bold text-[#0A302C] hover:underline">
                          {lead.name}
                        </Link>
                        <p className="text-[12px] text-[#52635F]">
                          {lead.phone}
                          {lead.optedOut && " • Opted out"}
                        </p>
                      </td>
                      <td>
                        {lead.configuration || "Type not shared"} • {lead.budgetText || "Budget not shared"}
                        <p className="text-[12px] text-[#52635F]">{lead.project?.name || lead.preferredLocation || "Location not shared"}</p>
                      </td>
                      <td>
                        <Badge tone="teal">{LEAD_STAGE_LABELS[lead.stage]}</Badge>
                      </td>
                      <td>
                        <Badge tone={temp === "Hot" ? "hot" : temp === "Warm" ? "warm" : "cold"}>
                          {temp} ({lead.score})
                        </Badge>
                      </td>
                      <td className="text-[13px] text-[#52635F]">{label(lead.source)}</td>
                      <td className="text-[13px]">{lead.owner?.name || "Unassigned"}</td>
                    </tr>
                  );
                })}
              </DataTable>
              {pagination.pages > 1 && <Pager page={page} pages={pagination.pages} onPage={(p) => set("page", String(p))} />}
            </>
          )
        }
      </QueryView>

      {dialog === "add" && <AddLeadDialog onClose={() => setDialog(null)} />}
      {dialog === "import" && <ImportLeadsDialog onClose={() => setDialog(null)} />}
      <Dialog open={dialog === "view"} onClose={() => setDialog(null)} title="Save this view" description="Only you see your saved views.">
        <form
          onSubmit={(e) =>
            run({
              method: "POST",
              path: "/api/saved-views",
              body: { ...formValues(e), filtersJson: JSON.stringify(Object.fromEntries(filters)) },
              done: "View saved.",
              then: () => setDialog(null),
            })
          }
        >
          <Input label="Name" name="name" required minLength={2} maxLength={80} placeholder="Hot leads in Narapally" />
          <FormButtons onCancel={() => setDialog(null)} pending={pending} submit="Save view" />
        </form>
      </Dialog>
    </div>
  );
}

export function Pager({ page, pages, onPage }: { page: number; pages: number; onPage: (page: number) => void }) {
  return (
    <nav aria-label="Pages" className="flex items-center justify-between gap-3">
      <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        Previous
      </Button>
      <span className="text-[13px] text-[#52635F]">
        Page {page} of {pages}
      </span>
      <Button size="sm" variant="secondary" disabled={page >= pages} onClick={() => onPage(page + 1)}>
        Next
      </Button>
    </nav>
  );
}
