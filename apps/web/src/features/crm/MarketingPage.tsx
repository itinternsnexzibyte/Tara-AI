import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Plus, RefreshCw } from "lucide-react";
import { formatPriceInr, LEAD_SOURCES } from "@tara/shared";
import { Badge, Button, Dialog, EmptyState, Input, Select, Textarea } from "@tara/ui";
import { DataTable, dateTime, FormButtons, formValues, label, Notice, PageHeader, QueryView, useAction, useApi } from "../../components/CrmKit.js";
import { ProjectSelect } from "../../components/pickers.js";
import { useAuth } from "../../context/AuthContext.js";
import { AdCopyCard, AssetLibrary, TrackedLinkCard } from "./MarketingTools.js";

interface Campaign {
  id: string;
  name: string;
  channel: string;
  projectId: string | null;
  audience: string | null;
  locationText: string | null;
  budgetPaise: number;
  spendPaise: number;
  spendUpdatedAt: string | null;
  status: string;
  utmCampaign: string | null;
  landingPageUrl: string | null;
  externalCampaignId: string | null;
  creatives: string[];
  startsAt: string | null;
  endsAt: string | null;
  leadsCount: number;
  qualifiedCount: number;
  convertedCount: number;
  revenuePaise: number;
  costPerLeadPaise: number | null;
  costPerQualifiedPaise: number | null;
}
const money = (v: number | null) => (v === null ? "—" : formatPriceInr(v));
const rupees = (v?: string) => Math.round(Number(v ?? 0) * 100);

export function MarketingPage() {
  const { can } = useAuth();
  const manage = can("campaigns.manage");
  const query = useApi<{ items: Campaign[] }>("/api/campaigns");
  const [dialog, setDialog] = useState<"new" | Campaign | null>(null);
  const { run, pending, notice } = useAction();
  return (
    <div className="space-y-6">
      <PageHeader title="Marketing" description="Campaigns with the leads, sales and cost they really produced.">
        {manage && (
          <>
            <Button
              variant="secondary"
              loading={pending}
              leftIcon={<RefreshCw className="h-4 w-4" />}
              onClick={() =>
                run({
                  method: "POST",
                  path: "/api/campaigns/sync-spend",
                  done: (r: { updated?: number; message?: string }) => r.message ?? `Spend updated for ${r.updated ?? 0} campaigns.`,
                })
              }
            >
              Get spend from Meta
            </Button>
            <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setDialog("new")}>
              New campaign
            </Button>
          </>
        )}
      </PageHeader>
      <Notice value={notice} />
      <QueryView query={query}>
        {({ items }) =>
          items.length === 0 ? (
            <EmptyState title="No campaigns yet" description="Create one, then use its tag in your tracked links so leads are counted here." />
          ) : (
            <DataTable head={["Campaign", "Status", "Leads", "Qualified", "Sales", "Spend", "Cost per lead", "Cost per qualified", "Action"]}>
              {items.map((c) => (
                <tr key={c.id}>
                  <td>
                    <p className="font-bold">{c.name}</p>
                    <p className="text-[12px] text-[#52635F]">
                      {label(c.channel)}
                      {c.utmCampaign && ` • ${c.utmCampaign}`}
                    </p>
                  </td>
                  <td>
                    <Badge tone={c.status === "ACTIVE" ? "teal" : "neutral"}>{label(c.status)}</Badge>
                  </td>
                  <td>
                    <Link to={`/crm/leads?campaignId=${c.id}`} className="font-bold text-[#0F4C45] hover:underline">
                      {c.leadsCount}
                    </Link>
                  </td>
                  <td>{c.qualifiedCount}</td>
                  <td className="whitespace-nowrap">
                    {c.convertedCount}
                    {c.revenuePaise > 0 && <p className="text-[12px] text-[#52635F]">{formatPriceInr(c.revenuePaise)}</p>}
                  </td>
                  <td className="whitespace-nowrap">
                    {c.spendPaise > 0 ? formatPriceInr(c.spendPaise) : "Not entered"}
                    <p className="text-[12px] text-[#52635F]">{c.spendUpdatedAt ? dateTime(c.spendUpdatedAt) : c.budgetPaise > 0 ? `of ${formatPriceInr(c.budgetPaise)}` : ""}</p>
                  </td>
                  <td>{money(c.costPerLeadPaise)}</td>
                  <td>{money(c.costPerQualifiedPaise)}</td>
                  <td>
                    {manage && (
                      <Button size="sm" variant="secondary" onClick={() => setDialog(c)}>
                        Edit
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </DataTable>
          )
        }
      </QueryView>
      <div className="grid gap-6 lg:grid-cols-2">
        <TrackedLinkCard campaigns={query.data?.items ?? []} />
        {manage && <AdCopyCard />}
      </div>
      <AssetLibrary manage={manage} campaigns={query.data?.items ?? []} />
      <ProjectVolume />
      {dialog && <CampaignDialog campaign={dialog === "new" ? undefined : dialog} onClose={() => setDialog(null)} />}
    </div>
  );
}

function ProjectVolume() {
  const query = useApi<{ projectVolume: Array<{ projectId: string; name: string; leads: number; qualified: number; qualifiedRate: number }> }>("/api/marketing/analytics");
  return (
    <section className="space-y-3">
      <h2 className="text-[18px] font-bold text-[#0A302C]">Leads by project</h2>
      <QueryView query={query}>
        {({ projectVolume }) => (
          <DataTable head={["Project", "Leads", "Qualified", "Qualified rate"]}>
            {projectVolume.map((p) => (
              <tr key={p.projectId}>
                <td className="font-bold">{p.name}</td>
                <td>{p.leads}</td>
                <td>{p.qualified}</td>
                <td>{p.leads > 0 ? `${p.qualifiedRate}%` : "—"}</td>
              </tr>
            ))}
          </DataTable>
        )}
      </QueryView>
    </section>
  );
}

function CampaignDialog({ campaign: c, onClose }: { campaign?: Campaign; onClose: () => void }) {
  const { run, pending, notice, fields } = useAction();
  function submit(e: React.FormEvent<HTMLFormElement>) {
    const v = formValues(e);
    const spend = rupees(v.spend);
    run({
      method: c ? "PATCH" : "POST",
      path: c ? `/api/campaigns/${c.id}` : "/api/campaigns",
      body: {
        name: v.name,
        channel: v.channel,
        status: v.status,
        projectId: v.projectId ?? null,
        audience: v.audience ?? "",
        locationText: v.locationText ?? "",
        utmCampaign: v.utmCampaign,
        landingPageUrl: v.landingPageUrl ?? "",
        externalCampaignId: v.externalCampaignId ?? "",
        creatives: (v.creatives ?? "").split("\n").map((s) => s.trim()).filter(Boolean),
        startsAt: v.startsAt ?? null,
        endsAt: v.endsAt ?? null,
        budgetPaise: rupees(v.budget),
        ...(spend !== (c?.spendPaise ?? 0) ? { spendPaise: spend } : {}),
      },
      then: onClose,
    });
  }
  return (
    <Dialog open onClose={onClose} title={c ? `Edit ${c.name}` : "New campaign"} maxWidthClass="max-w-2xl">
      <form className="space-y-4" onSubmit={submit}>
        <Notice value={notice} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Name" name="name" required minLength={2} defaultValue={c?.name} error={fields.name} />
          <Select label="Channel" name="channel" defaultValue={c?.channel ?? "META_ADS"}>
            {LEAD_SOURCES.map((s) => (
              <option key={s} value={s}>
                {label(s)}
              </option>
            ))}
          </Select>
          <ProjectSelect name="projectId" defaultValue={c?.projectId ?? ""} blank="All projects" />
          <Select label="Status" name="status" defaultValue={c?.status ?? "ACTIVE"}>
            {["ACTIVE", "PAUSED", "COMPLETED"].map((s) => (
              <option key={s} value={s}>
                {label(s)}
              </option>
            ))}
          </Select>
          <Input label="Budget (₹)" name="budget" type="number" min={0} step="any" defaultValue={c ? c.budgetPaise / 100 : ""} />
          <Input label="Spent so far (₹)" name="spend" type="number" min={0} step="any" defaultValue={c ? c.spendPaise / 100 : ""} />
          <Input label="Starts" name="startsAt" type="date" defaultValue={c?.startsAt?.slice(0, 10)} />
          <Input label="Ends" name="endsAt" type="date" defaultValue={c?.endsAt?.slice(0, 10)} error={fields.endsAt} />
          <Input label="Campaign tag (utm_campaign)" name="utmCampaign" defaultValue={c?.utmCampaign ?? ""} error={fields.utmCampaign} />
          <Input label="Meta or Google campaign ID" name="externalCampaignId" defaultValue={c?.externalCampaignId ?? ""} hint="Links ad leads and spend to this campaign." />
          <Input label="Target location" name="locationText" defaultValue={c?.locationText ?? ""} />
          <Input label="Landing page link" name="landingPageUrl" defaultValue={c?.landingPageUrl ?? ""} />
        </div>
        <Input label="Audience" name="audience" defaultValue={c?.audience ?? ""} />
        <Textarea label="Ad creative links (one per line)" name="creatives" defaultValue={c?.creatives.join("\n")} />
        <FormButtons onCancel={onClose} pending={pending} />
      </form>
    </Dialog>
  );
}
