import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Check, Plus } from "lucide-react";
import { formatPriceInr, UNIT_STATUSES } from "@tara/shared";
import {
  Badge,
  Button,
  Card,
  Dialog,
  EmptyState,
  ErrorState,
  Input,
  Select,
  Skeleton,
  Table,
  Textarea,
} from "@tara/ui";
import { apiFetch } from "../../lib/api.js";

/* ================= PROPERTIES & INVENTORY ADMIN ================= */
export function PropertiesAdminPage() {
  const qc = useQueryClient();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["crm-properties-admin"],
    queryFn: () =>
      apiFetch<{
        items: Array<{
          id: string;
          name: string;
          slug: string;
          location: { name: string };
          propertyType: string;
          status: string;
          approvals: string;
          units: Array<{
            id: string;
            number: string;
            config: string;
            areaSqft: number;
            pricePaise: number;
            status: string;
          }>;
        }>;
      }>("/api/projects"),
  });

  const unitMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiFetch(`/api/units/${id}`, { method: "PATCH", body: JSON.stringify({ status }) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["crm-properties-admin"] });
      qc.invalidateQueries({ queryKey: ["crm-overview"] });
    },
  });

  if (isLoading) return <Skeleton className="h-72" />;
  if (error || !data) return <ErrorState message="Could not load properties." onRetry={() => refetch()} />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[30px] leading-[38px] font-semibold text-[#0A302C]">
          Properties & Inventory
        </h1>
        <p className="text-[14px] text-[#52635F]">
          Updating unit availability here immediately updates the public website and Tara AI.
        </p>
      </div>

      <div className="space-y-6">
        {data.items.map((project) => (
          <Card key={project.id}>
            <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
              <div>
                <h2 className="text-[18px] font-bold text-[#0A302C]">{project.name}</h2>
                <p className="text-[13px] text-[#52635F]">
                  {project.location.name} • {project.approvals}
                </p>
              </div>
              <Link to={`/projects/${project.slug}`}>
                <Button size="sm" variant="secondary">
                  View public page
                </Button>
              </Link>
            </div>

            <Table>
              <thead className="bg-[#F6F7F4] text-[13px] font-semibold text-[#52635F]">
                <tr>
                  <th className="px-4 py-2.5">Unit</th>
                  <th className="px-4 py-2.5">Config</th>
                  <th className="px-4 py-2.5">Area</th>
                  <th className="px-4 py-2.5">Price</th>
                  <th className="px-4 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D5DDD9]">
                {project.units.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-2.5 font-bold text-[#0A302C]">{u.number}</td>
                    <td className="px-4 py-2.5">{u.config}</td>
                    <td className="px-4 py-2.5">{u.areaSqft.toLocaleString("en-IN")} sq ft</td>
                    <td className="px-4 py-2.5 font-semibold">{formatPriceInr(u.pricePaise)}</td>
                    <td className="px-4 py-2.5">
                      <select
                        aria-label={`Status for unit ${u.number}`}
                        value={u.status}
                        onChange={(e) => unitMutation.mutate({ id: u.id, status: e.target.value })}
                        className="h-9 rounded-[6px] border border-[#D5DDD9] bg-white px-2.5 text-[13px] font-medium"
                      >
                        {UNIT_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card>
        ))}
      </div>
    </div>
  );
}

/* ================= CALLS CONSOLE ================= */
export function CallsPage() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["crm-calls"],
    queryFn: () =>
      apiFetch<{
        items: Array<{
          id: string;
          language: string;
          status: string;
          outcome: string | null;
          createdAt: string;
          lead: { id: string; name: string; phone: string };
        }>;
      }>("/api/calls"),
  });

  if (isLoading) return <Skeleton className="h-64" />;
  if (error || !data) return <ErrorState message="Could not load call logs." onRetry={() => refetch()} />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[30px] leading-[38px] font-semibold text-[#0A302C]">
          AI Call Console
        </h1>
        <p className="text-[14px] text-[#52635F]">
          Consent-verified outbound calls. Unconfigured telephony providers are reported honestly —
          never faked.
        </p>
      </div>

      {data.items.length === 0 ? (
        <EmptyState
          title="No calls queued yet"
          description="Click Call on any hot lead in Overview or a Lead Profile to queue a consented call."
        />
      ) : (
        <Table>
          <thead className="bg-[#F6F7F4] text-[13px] font-semibold text-[#52635F]">
            <tr>
              <th className="px-4 py-3">Lead</th>
              <th className="px-4 py-3">Language</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Outcome</th>
              <th className="px-4 py-3">Time</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#D5DDD9]">
            {data.items.map((c) => (
              <tr key={c.id}>
                <td className="px-4 py-3 font-bold text-[#0A302C]">
                  <Link to={`/crm/leads/${c.lead.id}`} className="hover:underline">
                    {c.lead.name}
                  </Link>
                </td>
                <td className="px-4 py-3 uppercase">{c.language}</td>
                <td className="px-4 py-3">
                  <Badge tone={c.status === "COMPLETED" ? "teal" : "warm"}>{c.status}</Badge>
                </td>
                <td className="px-4 py-3 text-[#52635F]">{c.outcome || "—"}</td>
                <td className="px-4 py-3 text-[13px] text-[#52635F]">
                  {new Date(c.createdAt).toLocaleString("en-IN")}
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </div>
  );
}

/* ================= FOLLOW-UPS ================= */
export function FollowUpsPage() {
  const qc = useQueryClient();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["crm-followups"],
    queryFn: () =>
      apiFetch<{
        items: Array<{
          id: string;
          title: string;
          channel: string;
          dueAt: string;
          status: string;
          lead: { id: string; name: string; phone: string };
        }>;
      }>("/api/follow-ups"),
  });

  const completeMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/follow-ups/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "COMPLETED", outcome: "Completed by sales team" }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["crm-followups"] }),
  });

  if (isLoading) return <Skeleton className="h-64" />;
  if (error || !data) return <ErrorState message="Could not load follow-ups." onRetry={() => refetch()} />;

  return (
    <div className="space-y-6">
      <h1 className="font-display text-[30px] leading-[38px] font-semibold text-[#0A302C]">
        Follow-ups
      </h1>
      {data.items.length === 0 ? (
        <EmptyState title="All caught up" description="No pending follow-ups right now." />
      ) : (
        <Table>
          <thead className="bg-[#F6F7F4] text-[13px] font-semibold text-[#52635F]">
            <tr>
              <th className="px-4 py-3">Task</th>
              <th className="px-4 py-3">Lead</th>
              <th className="px-4 py-3">Due</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#D5DDD9]">
            {data.items.map((f) => (
              <tr key={f.id}>
                <td className="px-4 py-3 font-medium text-[#0A302C]">{f.title}</td>
                <td className="px-4 py-3">
                  <Link to={`/crm/leads/${f.lead.id}`} className="font-bold text-[#0F4C45] hover:underline">
                    {f.lead.name}
                  </Link>
                </td>
                <td className="px-4 py-3 text-[13px] text-[#52635F]">
                  {new Date(f.dueAt).toLocaleString("en-IN")}
                </td>
                <td className="px-4 py-3">
                  <Badge tone={f.status === "COMPLETED" ? "teal" : "warm"}>{f.status}</Badge>
                </td>
                <td className="px-4 py-3">
                  {f.status !== "COMPLETED" && (
                    <Button
                      size="sm"
                      variant="secondary"
                      leftIcon={<Check className="h-3.5 w-3.5" />}
                      onClick={() => completeMutation.mutate(f.id)}
                    >
                      Mark done
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </div>
  );
}

/* ================= SITE VISITS ================= */
export function SiteVisitsPage() {
  const qc = useQueryClient();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["crm-visits"],
    queryFn: () =>
      apiFetch<{
        items: Array<{
          id: string;
          slotAt: string;
          status: string;
          notes: string | null;
          lead: { id: string; name: string; phone: string };
          project: { name: string };
        }>;
      }>("/api/site-visits"),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiFetch(`/api/site-visits/${id}`, { method: "PATCH", body: JSON.stringify({ status }) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["crm-visits"] });
      qc.invalidateQueries({ queryKey: ["crm-overview"] });
    },
  });

  if (isLoading) return <Skeleton className="h-64" />;
  if (error || !data) return <ErrorState message="Could not load site visits." onRetry={() => refetch()} />;

  return (
    <div className="space-y-6">
      <h1 className="font-display text-[30px] leading-[38px] font-semibold text-[#0A302C]">
        Site visits
      </h1>
      {data.items.length === 0 ? (
        <EmptyState title="No site visits scheduled" description="Schedule a visit from any lead profile." />
      ) : (
        <Table>
          <thead className="bg-[#F6F7F4] text-[13px] font-semibold text-[#52635F]">
            <tr>
              <th className="px-4 py-3">Lead</th>
              <th className="px-4 py-3">Project</th>
              <th className="px-4 py-3">Slot</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#D5DDD9]">
            {data.items.map((v) => (
              <tr key={v.id}>
                <td className="px-4 py-3 font-bold text-[#0A302C]">
                  <Link to={`/crm/leads/${v.lead.id}`} className="hover:underline">
                    {v.lead.name}
                  </Link>
                </td>
                <td className="px-4 py-3">{v.project.name}</td>
                <td className="px-4 py-3 text-[13px] text-[#52635F]">
                  {new Date(v.slotAt).toLocaleString("en-IN")}
                </td>
                <td className="px-4 py-3">
                  <Badge tone={v.status === "COMPLETED" ? "teal" : "brass"}>{v.status}</Badge>
                </td>
                <td className="px-4 py-3">
                  {v.status !== "COMPLETED" && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => statusMutation.mutate({ id: v.id, status: "COMPLETED" })}
                    >
                      Mark completed
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </div>
  );
}

/* ================= AI KNOWLEDGE APPROVAL ================= */
export function KnowledgePage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ projectId: "", title: "", category: "FAQ", text: "" });

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["crm-knowledge"],
    queryFn: () =>
      apiFetch<{
        items: Array<{
          id: string;
          title: string;
          category: string;
          text: string;
          approved: boolean;
          version: number;
          project: { name: string };
        }>;
      }>("/api/knowledge"),
  });

  const { data: projects } = useQuery({
    queryKey: ["crm-projects-knowledge"],
    queryFn: () => apiFetch<{ items: Array<{ id: string; name: string }> }>("/api/projects"),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiFetch("/api/knowledge", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          projectId: form.projectId || projects?.items[0]?.id,
        }),
      }),
    onSuccess: () => {
      setOpen(false);
      setForm({ projectId: "", title: "", category: "FAQ", text: "" });
      qc.invalidateQueries({ queryKey: ["crm-knowledge"] });
    },
  });

  const approveMutation = useMutation({
    mutationFn: ({ id, approved }: { id: string; approved: boolean }) =>
      apiFetch(`/api/knowledge/${id}/approve`, {
        method: "PATCH",
        body: JSON.stringify({ approved }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["crm-knowledge"] }),
  });

  if (isLoading) return <Skeleton className="h-64" />;
  if (error || !data) return <ErrorState message="Could not load knowledge base." onRetry={() => refetch()} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-[30px] leading-[38px] font-semibold text-[#0A302C]">
            Tara AI Knowledge Base
          </h1>
          <p className="text-[14px] text-[#52635F]">
            Tara only cites approved knowledge chunks. Drafts remain invisible until approved.
          </p>
        </div>
        <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setOpen(true)}>
          Add knowledge
        </Button>
      </div>

      <div className="grid gap-4">
        {data.items.map((k) => (
          <Card key={k.id}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-[16px] font-bold text-[#0A302C]">{k.title}</h2>
                  <Badge tone="neutral">{k.project.name}</Badge>
                  <Badge tone={k.approved ? "teal" : "warm"}>
                    {k.approved ? `Approved v${k.version}` : "Draft"}
                  </Badge>
                </div>
                <p className="mt-2 text-[14px] leading-6 text-[#52635F]">{k.text}</p>
              </div>
              <Button
                size="sm"
                variant={k.approved ? "secondary" : "primary"}
                onClick={() => approveMutation.mutate({ id: k.id, approved: !k.approved })}
              >
                {k.approved ? "Unpublish" : "Approve"}
              </Button>
            </div>
          </Card>
        ))}
      </div>

      <Dialog open={open} onClose={() => setOpen(false)} title="Add project knowledge chunk">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
        >
          <Select
            label="Project"
            value={form.projectId || projects?.items[0]?.id || ""}
            onChange={(e) => setForm({ ...form, projectId: e.target.value })}
          >
            {projects?.items.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
          <Input
            label="Title"
            required
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
          <Select
            label="Category"
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
          >
            <option value="PRICING">Pricing</option>
            <option value="APPROVALS">Approvals</option>
            <option value="AMENITIES">Amenities</option>
            <option value="LOCATION">Location</option>
            <option value="FAQ">FAQ</option>
            <option value="POLICY">Policy</option>
          </Select>
          <Textarea
            label="Approved factual text"
            required
            value={form.text}
            onChange={(e) => setForm({ ...form, text: e.target.value })}
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={createMutation.isPending}>
              Save draft
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}

/* ================= REPORTS ================= */
export function ReportsPage() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["crm-overview"],
    queryFn: () =>
      apiFetch<{
        kpis: {
          totalLeads: number;
          qualifiedLeads: number;
          siteVisits: number;
          convertedLeads: number;
          availableUnits: number;
          totalUnits: number;
          pendingFollowUps: number;
        };
        leadSources: Array<{ source: string; label: string; count: number }>;
      }>("/api/reports/overview"),
  });

  if (isLoading) return <Skeleton className="h-64" />;
  if (error || !data) return <ErrorState message="Could not load reports." onRetry={() => refetch()} />;

  const qualRate = data.kpis.totalLeads
    ? Math.round((data.kpis.qualifiedLeads / data.kpis.totalLeads) * 100)
    : 0;
  const convRate = data.kpis.totalLeads
    ? Math.round((data.kpis.convertedLeads / data.kpis.totalLeads) * 100)
    : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[30px] leading-[38px] font-semibold text-[#0A302C]">
          Reports & Funnel Analytics
        </h1>
        <p className="text-[14px] text-[#52635F]">
          Computed directly from persisted database records.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <p className="text-[13px] text-[#52635F]">Qualification rate</p>
          <p className="mt-2 font-display text-[32px] font-semibold text-[#0A302C]">{qualRate}%</p>
        </Card>
        <Card>
          <p className="text-[13px] text-[#52635F]">Conversion rate</p>
          <p className="mt-2 font-display text-[32px] font-semibold text-[#0A302C]">{convRate}%</p>
        </Card>
        <Card>
          <p className="text-[13px] text-[#52635F]">Pending follow-ups</p>
          <p className="mt-2 font-display text-[32px] font-semibold text-[#0A302C]">
            {data.kpis.pendingFollowUps}
          </p>
        </Card>
      </div>

      <Card>
        <h2 className="text-[16px] font-bold text-[#0A302C] mb-4">Attribution by source</h2>
        <Table>
          <thead className="bg-[#F6F7F4] text-[13px] font-semibold text-[#52635F]">
            <tr>
              <th className="px-4 py-3">Channel</th>
              <th className="px-4 py-3">Leads</th>
              <th className="px-4 py-3">Share</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#D5DDD9]">
            {data.leadSources.map((s) => (
              <tr key={s.source}>
                <td className="px-4 py-3 font-medium text-[#0A302C]">{s.label}</td>
                <td className="px-4 py-3 font-bold">{s.count}</td>
                <td className="px-4 py-3 text-[#52635F]">
                  {data.kpis.totalLeads ? Math.round((s.count / data.kpis.totalLeads) * 100) : 0}%
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
    </div>
  );
}
