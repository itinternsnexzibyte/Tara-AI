import React from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  Bar,
  BarChart,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AlertTriangle, PhoneCall, ShieldCheck, UserCog } from "lucide-react";
import { Badge, Button, Card, EmptyState, ErrorState, Skeleton } from "@tara/ui";
import { DashboardFilterBar } from "../../components/DashboardFilterBar.js";
import { apiFetch } from "../../lib/api.js";

interface AdminDashboardData {
  timezone: string;
  kpis: {
    totalLeads: number;
    newLeads: number;
    qualifiedLeads: number;
    convertedLeads: number;
    lostLeads: number;
    availableUnits: number;
    totalUnits: number;
  };
  trend: Array<{ label: string; leads: number; conversions: number }>;
  leadSources: Array<{ source: string; label: string; count: number }>;
  tara: {
    callsAttempted: number;
    callsAnswered: number;
    callsFailed: number;
    aiCost: number | null;
  };
  system: {
    integrationStatus: Array<{ name: string; status: string; error: string | null }>;
    recentAuditLogs: Array<{
      id: string;
      action: string;
      entityType: string;
      actor: string;
      role: string;
      createdAt: string;
    }>;
  };
  filterOptions: {
    projects: Array<{ id: string; name: string }>;
    executives: Array<{ id: string; name: string }>;
  };
}

export function AdminDashboardPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const queryStr = searchParams.toString();

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["dashboard-admin", queryStr],
    queryFn: () =>
      apiFetch<AdminDashboardData>(`/api/dashboard/admin${queryStr ? `?${queryStr}` : ""}`),
  });

  function goToLeads(extra: Record<string, string> = {}) {
    const next = new URLSearchParams(searchParams);
    next.delete("granularity");
    for (const [k, v] of Object.entries(extra)) {
      if (v) next.set(k, v);
    }
    navigate(`/crm/leads?${next.toString()}`);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-[30px] leading-[38px] font-semibold text-[#101014]">
            Admin Dashboard
          </h1>
          <p className="text-[14px] text-[#3D3D47]">
            Organization-wide leads, Tara AI voice metrics, and system health (Asia/Kolkata).
          </p>
        </div>
        <Link to="/crm/users">
          <Button leftIcon={<UserCog className="h-4 w-4" />}>Manage user roles</Button>
        </Link>
      </div>

      <DashboardFilterBar
        projects={data?.filterOptions.projects ?? []}
        executives={data?.filterOptions.executives ?? []}
        showExecutiveFilter
        showGranularity
      />

      {isLoading ? (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <Skeleton key={i} className="h-24" />
            ))}
          </div>
          <Skeleton className="h-72" />
        </div>
      ) : error || !data ? (
        <ErrorState
          title="Could not load Admin Dashboard"
          message={error instanceof Error ? error.message : "Please try again."}
          onRetry={() => refetch()}
        />
      ) : (
        <>
          {/* 6 KPI Cards (all clickable to matching lead list / inventory) */}
          <div className="grid gap-4 grid-cols-2 md:grid-cols-3 lg:grid-cols-6">
            {[
              { label: "Total leads", value: data.kpis.totalLeads, onClick: () => goToLeads() },
              { label: "New leads", value: data.kpis.newLeads, onClick: () => goToLeads({ stage: "NEW" }) },
              { label: "Qualified", value: data.kpis.qualifiedLeads, onClick: () => goToLeads({ stage: "QUALIFIED" }) },
              { label: "Converted", value: data.kpis.convertedLeads, onClick: () => goToLeads({ stage: "CONVERTED" }) },
              { label: "Lost leads", value: data.kpis.lostLeads, onClick: () => goToLeads({ stage: "LOST" }) },
              {
                label: "Available units",
                value: `${data.kpis.availableUnits}/${data.kpis.totalUnits}`,
                onClick: () => navigate("/crm/properties"),
              },
            ].map((kpi) => (
              <button
                key={kpi.label}
                type="button"
                onClick={kpi.onClick}
                className="text-left rounded-[14px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4169E1]"
              >
                <Card className="tara-card-hover h-full">
                  <p className="text-[12px] font-medium text-[#3D3D47]">{kpi.label}</p>
                  <p className="mt-2 font-display text-[28px] font-semibold text-[#101014]">
                    {kpi.value}
                  </p>
                </Card>
              </button>
            ))}
          </div>

          {/* Charts Row: Weekly/Monthly Lead & Conversion Trend + Lead Sources */}
          <div className="grid gap-6 lg:grid-cols-12">
            <Card className="lg:col-span-7">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-[16px] font-bold text-[#101014]">
                  Lead &amp; Conversion Trend ({searchParams.get("granularity") === "monthly" ? "Monthly" : "Weekly"})
                </h2>
                <Button size="sm" variant="text" onClick={() => goToLeads()}>
                  View leads →
                </Button>
              </div>
              <div className="h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.trend}>
                    <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: "#3D3D47", fontSize: 12 }} />
                    <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: "#3D3D47", fontSize: 12 }} width={28} />
                    <Tooltip contentStyle={{ borderRadius: 8, borderColor: "#D0D1DB", fontSize: 13 }} />
                    <Legend />
                    <Bar
                      dataKey="leads"
                      name="Leads"
                      fill="#3D3D47"
                      radius={[5, 5, 0, 0]}
                      cursor="pointer"
                      onClick={() => goToLeads()}
                    />
                    <Bar
                      dataKey="conversions"
                      name="Conversions"
                      fill="#4169E1"
                      radius={[5, 5, 0, 0]}
                      cursor="pointer"
                      onClick={() => goToLeads({ stage: "CONVERTED" })}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="lg:col-span-5">
              <h2 className="text-[16px] font-bold text-[#101014] mb-4">Lead Sources</h2>
              {data.leadSources.length === 0 ? (
                <EmptyState
                  title="No leads in period"
                  description="Adjust your date range or filters to view source attribution."
                />
              ) : (
                <div className="h-[240px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.leadSources} layout="vertical" margin={{ left: 10 }}>
                      <XAxis type="number" allowDecimals={false} hide />
                      <YAxis
                        type="category"
                        dataKey="label"
                        axisLine={false}
                        tickLine={false}
                        width={88}
                        tick={{ fill: "#101014", fontSize: 12 }}
                      />
                      <Tooltip contentStyle={{ borderRadius: 8, borderColor: "#D0D1DB", fontSize: 13 }} />
                      <Bar
                        dataKey="count"
                        name="Leads"
                        radius={[0, 6, 6, 0]}
                        cursor="pointer"
                        onClick={(entry) => {
                          if (entry?.source) goToLeads({ source: String(entry.source) });
                        }}
                      >
                        {data.leadSources.map((entry, idx) => (
                          <Cell key={entry.source} fill={idx === 0 ? "#4169E1" : "#3D3D47"} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>
          </div>

          {/* Tara AI Metrics + System Health & Audit Log */}
          <div className="grid gap-6 lg:grid-cols-12">
            <Card className="lg:col-span-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-[16px] font-bold text-[#101014]">
                  <PhoneCall className="h-4 w-4 text-[#4169E1]" /> Tara AI Performance
                </h2>
                <Link to="/crm/calls" className="text-[13px] font-bold text-[#4169E1] hover:underline">
                  Call logs →
                </Link>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-[10px] border border-[#D0D1DB] bg-[#F4F5F7] p-3.5">
                  <p className="text-[12px] text-[#3D3D47]">Calls attempted</p>
                  <p className="mt-1 font-display text-[24px] font-semibold text-[#101014]">
                    {data.tara.callsAttempted}
                  </p>
                </div>
                <div className="rounded-[10px] border border-[#D0D1DB] bg-[#F4F5F7] p-3.5">
                  <p className="text-[12px] text-[#3D3D47]">Calls answered</p>
                  <p className="mt-1 font-display text-[24px] font-semibold text-[#101014]">
                    {data.tara.callsAnswered}
                  </p>
                </div>
                <div className="rounded-[10px] border border-[#D0D1DB] bg-[#F4F5F7] p-3.5">
                  <p className="text-[12px] text-[#3D3D47]">Calls failed</p>
                  <p className="mt-1 font-display text-[24px] font-semibold text-[#C93B3B]">
                    {data.tara.callsFailed}
                  </p>
                </div>
                <div className="rounded-[10px] border border-[#D0D1DB] bg-[#F4F5F7] p-3.5">
                  <p className="text-[12px] text-[#3D3D47]">AI cost</p>
                  <p className="mt-1 text-[16px] font-bold text-[#3D3D47]">
                    {data.tara.aiCost === null ? "Not available" : `₹${data.tara.aiCost}`}
                  </p>
                </div>
              </div>

              <div className="border-t border-[#D0D1DB] pt-4 space-y-2.5">
                <p className="text-[13px] font-bold text-[#101014]">Integration status &amp; alerts</p>
                {data.system.integrationStatus.map((item) => (
                  <div
                    key={item.name}
                    className="flex items-start justify-between gap-2 rounded-[8px] border border-[#D0D1DB] px-3 py-2"
                  >
                    <div>
                      <p className="text-[13px] font-semibold text-[#101014]">{item.name}</p>
                      {item.error && (
                        <p className="text-[12px] text-[#3D3D47] flex items-center gap-1 mt-0.5">
                          <AlertTriangle className="h-3.5 w-3.5 text-[#C93B3B] shrink-0" />
                          {item.error}
                        </p>
                      )}
                    </div>
                    <Badge tone={item.status === "CONNECTED" ? "teal" : "warm"}>{item.status}</Badge>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="lg:col-span-7 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-[16px] font-bold text-[#101014]">
                  <ShieldCheck className="h-4 w-4 text-[#4169E1]" /> Recent Audit Log
                </h2>
                <Link to="/crm/users" className="text-[13px] font-bold text-[#4169E1] hover:underline">
                  User roles →
                </Link>
              </div>

              {data.system.recentAuditLogs.length === 0 ? (
                <EmptyState title="No audit events yet" description="System and user actions will appear here." />
              ) : (
                <div className="divide-y divide-[#D0D1DB]">
                  {data.system.recentAuditLogs.map((log) => (
                    <div key={log.id} className="flex items-center justify-between gap-3 py-2.5 text-[13px]">
                      <div className="min-w-0">
                        <p className="font-bold text-[#101014] truncate">{log.action}</p>
                        <p className="text-[#3D3D47]">
                          {log.actor} ({log.role}) • {log.entityType}
                        </p>
                      </div>
                      <time className="shrink-0 text-[12px] text-[#3D3D47]">
                        {new Date(log.createdAt).toLocaleString("en-IN", {
                          timeZone: "Asia/Kolkata",
                          day: "numeric",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </time>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
