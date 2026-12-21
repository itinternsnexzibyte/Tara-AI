import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Plus } from "lucide-react";
import { Button, Card, Dialog, ErrorState, Input, Select, Skeleton } from "@tara/ui";
import { apiFetch } from "../../lib/api.js";

interface OverviewData {
  kpis: {
    totalLeads: number;
    qualifiedLeads: number;
    siteVisits: number;
    convertedLeads: number;
    availableUnits: number;
    totalUnits: number;
    pendingFollowUps: number;
  };
  leadsPerWeek: Array<{ week: string; leads: number }>;
  leadSources: Array<{ source: string; label: string; count: number }>;
  hotLeadsWaiting: Array<{
    id: string;
    name: string;
    configuration: string;
    budgetText: string;
    preferredLocation: string;
    score: number;
    stage: string;
  }>;
}

export function OverviewPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [addOpen, setAddOpen] = useState(false);
  const [callNotice, setCallNotice] = useState<string | null>(null);
  const [leadForm, setLeadForm] = useState({
    name: "",
    phone: "",
    preferredLocation: "Narapally",
    configuration: "3 BHK",
    budgetText: "₹80 lakh",
  });

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["crm-overview"],
    queryFn: () => apiFetch<OverviewData>("/api/reports/overview"),
  });

  const addLeadMutation = useMutation({
    mutationFn: () =>
      apiFetch("/api/leads", {
        method: "POST",
        body: JSON.stringify({ ...leadForm, source: "MANUAL", consentGranted: true }),
      }),
    onSuccess: () => {
      setAddOpen(false);
      setLeadForm({ name: "", phone: "", preferredLocation: "Narapally", configuration: "3 BHK", budgetText: "₹80 lakh" });
      qc.invalidateQueries({ queryKey: ["crm-overview"] });
      qc.invalidateQueries({ queryKey: ["crm-leads"] });
    },
  });

  const callMutation = useMutation({
    mutationFn: (leadId: string) =>
      apiFetch<{ call: { status: string; outcome: string } }>("/api/calls", {
        method: "POST",
        body: JSON.stringify({ leadId, language: "en" }),
      }),
    onSuccess: (res) => {
      setCallNotice(`Call logged (${res.call.status}): ${res.call.outcome}`);
      qc.invalidateQueries({ queryKey: ["crm-calls"] });
    },
    onError: (err) => {
      setCallNotice(err instanceof Error ? err.message : "Could not queue call.");
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-52" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
        <Skeleton className="h-72" />
      </div>
    );
  }

  if (error || !data) {
    return <ErrorState message="Could not load CRM overview." onRetry={() => refetch()} />;
  }

  const maxSource = Math.max(1, ...data.leadSources.map((s) => s.count));

  return (
    <div className="space-y-6">
      {/* Header matching page 5 top mockup */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-[30px] leading-[38px] font-semibold text-[#0A302C]">
            Overview
          </h1>
          <p className="text-[14px] text-[#52635F]">
            Live database metrics • {data.kpis.availableUnits} of {data.kpis.totalUnits} units available
          </p>
        </div>
        <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setAddOpen(true)}>
          Add lead
        </Button>
      </div>

      {callNotice && (
        <div className="flex items-center justify-between rounded-[10px] border border-[#C8DBD0] bg-[#DDE8E2]/60 px-4 py-3 text-[14px] text-[#0A302C]">
          <span>{callNotice}</span>
          <button
            type="button"
            onClick={() => setCallNotice(null)}
            className="text-[13px] font-bold text-[#0F4C45] hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 4 KPI cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <p className="text-[13px] font-medium text-[#52635F]">Total leads</p>
          <p className="mt-2 font-display text-[34px] font-semibold text-[#0A302C]">
            {data.kpis.totalLeads}
          </p>
        </Card>
        <Card>
          <p className="text-[13px] font-medium text-[#52635F]">Qualified</p>
          <p className="mt-2 font-display text-[34px] font-semibold text-[#0A302C]">
            {data.kpis.qualifiedLeads}
          </p>
        </Card>
        <Card>
          <p className="text-[13px] font-medium text-[#52635F]">Site visits</p>
          <p className="mt-2 font-display text-[34px] font-semibold text-[#0A302C]">
            {data.kpis.siteVisits}
          </p>
        </Card>
        <Card>
          <p className="text-[13px] font-medium text-[#52635F]">Converted</p>
          <p className="mt-2 font-display text-[34px] font-semibold text-[#0A302C]">
            {data.kpis.convertedLeads}
          </p>
        </Card>
      </div>

      {/* Charts row matching page 5 mockup */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <h2 className="text-[16px] font-bold text-[#0A302C] mb-4">Leads per week</h2>
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.leadsPerWeek}>
                <XAxis dataKey="week" axisLine={false} tickLine={false} tick={{ fill: "#52635F", fontSize: 12 }} />
                <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: "#52635F", fontSize: 12 }} width={28} />
                <Tooltip
                  cursor={{ fill: "#F6F7F4" }}
                  contentStyle={{ borderRadius: 8, borderColor: "#D5DDD9", fontSize: 13 }}
                />
                <Bar dataKey="leads" radius={[6, 6, 0, 0]} maxBarSize={36}>
                  {data.leadsPerWeek.map((entry, idx) => (
                    <Cell
                      key={entry.week}
                      fill={idx === data.leadsPerWeek.length - 1 ? "#4169E1" : "#3D3D47"}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="lg:col-span-5">
          <h2 className="text-[16px] font-bold text-[#0A302C] mb-4">Lead sources</h2>
          <div className="space-y-4">
            {data.leadSources.map((src) => (
              <div key={src.source} className="space-y-1.5">
                <div className="flex items-center justify-between text-[14px]">
                  <span className="font-medium text-[#17211F]">{src.label}</span>
                  <span className="font-bold text-[#0A302C]">{src.count}</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#DDE8E2]">
                  <div
                    className="h-full rounded-full bg-[#0F4C45]"
                    style={{ width: `${Math.round((src.count / maxSource) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Hot leads waiting for a call */}
      <Card>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-[16px] font-bold text-[#0A302C]">Hot leads waiting for a call</h2>
          <Link to="/crm/leads" className="text-[13px] font-bold text-[#0F4C45] hover:underline">
            View all leads →
          </Link>
        </div>

        {data.hotLeadsWaiting.length === 0 ? (
          <p className="text-[14px] text-[#52635F]">No hot leads pending right now.</p>
        ) : (
          <div className="divide-y divide-[#D5DDD9]">
            {data.hotLeadsWaiting.map((lead) => (
              <div
                key={lead.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={() => navigate(`/crm/leads/${lead.id}`)}
                    className="text-left text-[15px] font-bold text-[#0A302C] hover:text-[#0F4C45] hover:underline"
                  >
                    {lead.name}
                  </button>
                  <p className="text-[14px] text-[#52635F]">
                    {lead.configuration}, {lead.budgetText}, {lead.preferredLocation}
                  </p>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  loading={callMutation.isPending && callMutation.variables === lead.id}
                  onClick={() => callMutation.mutate(lead.id)}
                >
                  Call
                </Button>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Dialog open={addOpen} onClose={() => setAddOpen(false)} title="Add new lead">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            addLeadMutation.mutate();
          }}
        >
          <Input
            label="Full name"
            required
            value={leadForm.name}
            onChange={(e) => setLeadForm({ ...leadForm, name: e.target.value })}
          />
          <Input
            label="Mobile number"
            required
            value={leadForm.phone}
            onChange={(e) => setLeadForm({ ...leadForm, phone: e.target.value })}
            placeholder="9848012345"
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Preferred location"
              value={leadForm.preferredLocation}
              onChange={(e) => setLeadForm({ ...leadForm, preferredLocation: e.target.value })}
            />
            <Select
              label="Configuration"
              value={leadForm.configuration}
              onChange={(e) => setLeadForm({ ...leadForm, configuration: e.target.value })}
            >
              <option value="2 BHK">2 BHK</option>
              <option value="3 BHK">3 BHK</option>
              <option value="Open plot">Open plot</option>
              <option value="4 BHK Villa">4 BHK Villa</option>
            </Select>
          </div>
          <Input
            label="Budget"
            value={leadForm.budgetText}
            onChange={(e) => setLeadForm({ ...leadForm, budgetText: e.target.value })}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={addLeadMutation.isPending}>
              Create lead
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
