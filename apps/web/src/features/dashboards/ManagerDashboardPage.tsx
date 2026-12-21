import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AlertCircle, CalendarCheck, Flame, Users } from "lucide-react";
import { LEAD_STAGE_LABELS, LOST_REASON_LABELS, type LostReason } from "@tara/shared";
import { Badge, Card, EmptyState, ErrorState, Skeleton, Table } from "@tara/ui";
import { DashboardFilterBar } from "../../components/DashboardFilterBar.js";
import { apiFetch } from "../../lib/api.js";

interface ManagerDashboardData {
  timezone: string;
  pipelineByStage: Array<{ stage: string; count: number }>;
  hotLeadsWaiting: Array<{
    id: string;
    name: string;
    phone: string;
    score: number;
    stage: string;
    configuration: string;
    budgetText: string;
    preferredLocation: string;
    ownerId: string | null;
    ownerName: string | null;
  }>;
  unassignedLeads: Array<{
    id: string;
    name: string;
    phone: string;
    score: number;
    source: string;
    configuration: string;
    budgetText: string;
    preferredLocation: string;
  }>;
  overdueByExecutive: Array<{
    executiveId: string;
    executiveName: string;
    count: number;
    items: Array<{ id: string; title: string; leadId: string; leadName: string; dueAt: string }>;
  }>;
  visitsSummary: { scheduled: number; completed: number };
  lostReasons?: Array<{ reason: string; count: number }>;
  executiveTable: Array<{
    id: string;
    name: string;
    email: string;
    assigned: number;
    contacted: number;
    visits: number;
    converted: number;
    conversionRate: number | null;
  }>;
  filterOptions: {
    projects: Array<{ id: string; name: string }>;
    executives: Array<{ id: string; name: string }>;
  };
}

export function ManagerDashboardPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [searchParams] = useSearchParams();
  const queryStr = searchParams.toString();
  const [notice, setNotice] = useState<string | null>(null);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["dashboard-manager", queryStr],
    queryFn: () =>
      apiFetch<ManagerDashboardData>(`/api/dashboard/manager${queryStr ? `?${queryStr}` : ""}`),
  });

  const assignMutation = useMutation({
    mutationFn: ({ leadId, ownerId }: { leadId: string; ownerId: string | null }) =>
      apiFetch(`/api/leads/${leadId}`, {
        method: "PATCH",
        body: JSON.stringify({ ownerId }),
      }),
    onSuccess: () => {
      setNotice("Lead assignment updated and synced across dashboards.");
      qc.invalidateQueries({ queryKey: ["dashboard-manager"] });
      qc.invalidateQueries({ queryKey: ["dashboard-executive"] });
      qc.invalidateQueries({ queryKey: ["crm-leads"] });
    },
    onError: (err) => setNotice(err instanceof Error ? err.message : "Could not reassign lead."),
  });

  function goToLeads(extra: Record<string, string> = {}) {
    const next = new URLSearchParams(searchParams);
    for (const [k, v] of Object.entries(extra)) {
      if (v) next.set(k, v);
    }
    navigate(`/crm/leads?${next.toString()}`);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[30px] leading-[38px] font-semibold text-[#101014]">
          Sales Manager Dashboard
        </h1>
        <p className="text-[14px] text-[#3D3D47]">
          Your team&apos;s pipeline, unassigned leads, overdue follow-ups, and conversion table.
        </p>
      </div>

      <DashboardFilterBar
        projects={data?.filterOptions.projects ?? []}
        executives={data?.filterOptions.executives ?? []}
        showExecutiveFilter
      />

      {notice && (
        <div
          role="status"
          className="flex items-center justify-between rounded-[10px] border border-[#C5D4FA] bg-[#EBF0FF] px-4 py-3 text-[14px] text-[#101014]"
        >
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-[13px] font-bold text-[#4169E1] hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-28" />
          <Skeleton className="h-64" />
        </div>
      ) : error || !data ? (
        <ErrorState
          title="Could not load Manager Dashboard"
          message={error instanceof Error ? error.message : "Please try again."}
          onRetry={() => refetch()}
        />
      ) : (
        <>
          {/* Team Pipeline by Stage + Site Visits Summary */}
          <div className="grid gap-4 lg:grid-cols-12">
            <Card className="lg:col-span-8">
              <h2 className="text-[16px] font-bold text-[#101014] mb-4">Team Pipeline by Stage</h2>
              {data.pipelineByStage.length === 0 ? (
                <EmptyState
                  title="No leads in selected period"
                  description="Clear filters or add leads to see your team's pipeline."
                />
              ) : (
                <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 md:grid-cols-4">
                  {data.pipelineByStage.map((s) => (
                    <button
                      key={s.stage}
                      type="button"
                      onClick={() => goToLeads({ stage: s.stage })}
                      className="tara-card-hover rounded-[10px] border border-[#D0D1DB] bg-[#F4F5F7] p-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4169E1]"
                    >
                      <p className="text-[12px] font-medium text-[#3D3D47]">
                        {LEAD_STAGE_LABELS[s.stage as keyof typeof LEAD_STAGE_LABELS] ?? s.stage}
                      </p>
                      <p className="mt-1 font-display text-[24px] font-semibold text-[#101014]">
                        {s.count}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </Card>

            <Card className="lg:col-span-4 flex flex-col justify-between">
              <div>
                <h2 className="flex items-center gap-2 text-[16px] font-bold text-[#101014] mb-4">
                  <CalendarCheck className="h-4 w-4 text-[#4169E1]" /> Site Visits
                </h2>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-[10px] border border-[#D0D1DB] bg-[#F4F5F7] p-4">
                    <p className="text-[12px] text-[#3D3D47]">Scheduled</p>
                    <p className="mt-1 font-display text-[28px] font-semibold text-[#101014]">
                      {data.visitsSummary.scheduled}
                    </p>
                  </div>
                  <div className="rounded-[10px] border border-[#D0D1DB] bg-[#F4F5F7] p-4">
                    <p className="text-[12px] text-[#3D3D47]">Completed</p>
                    <p className="mt-1 font-display text-[28px] font-semibold text-[#4169E1]">
                      {data.visitsSummary.completed}
                    </p>
                  </div>
                </div>
              </div>
              <Link
                to="/crm/site-visits"
                className="mt-4 inline-block text-[13px] font-bold text-[#4169E1] hover:underline"
              >
                Open site visits schedule →
              </Link>
            </Card>
          </div>

          {/* Hot Leads Waiting + Unassigned Leads with Assign / Reassign */}
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-[16px] font-bold text-[#101014]">
                  <Flame className="h-4 w-4 text-[#C93B3B]" /> Hot Leads Waiting ({data.hotLeadsWaiting.length})
                </h2>
                <button
                  type="button"
                  onClick={() => goToLeads({ temperature: "hot" })}
                  className="text-[13px] font-bold text-[#4169E1] hover:underline"
                >
                  View all →
                </button>
              </div>
              {data.hotLeadsWaiting.length === 0 ? (
                <EmptyState title="No hot leads waiting" description="All hot leads are handled." />
              ) : (
                <div className="divide-y divide-[#D0D1DB]">
                  {data.hotLeadsWaiting.map((lead) => (
                    <div key={lead.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <Link
                          to={`/crm/leads/${lead.id}`}
                          className="text-[14px] font-bold text-[#101014] hover:text-[#4169E1] hover:underline"
                        >
                          {lead.name}
                        </Link>
                        <p className="text-[12px] text-[#3D3D47]">
                          {lead.configuration} • {lead.budgetText} • {lead.preferredLocation}
                        </p>
                      </div>
                      <select
                        aria-label={`Assign ${lead.name}`}
                        value={lead.ownerId || ""}
                        disabled={assignMutation.isPending}
                        onChange={(e) =>
                          assignMutation.mutate({
                            leadId: lead.id,
                            ownerId: e.target.value || null,
                          })
                        }
                        className="h-9 rounded-[8px] border border-[#D0D1DB] bg-white px-2.5 text-[13px] font-medium text-[#101014] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4169E1]"
                      >
                        <option value="">Unassigned</option>
                        {data.filterOptions.executives.map((ex) => (
                          <option key={ex.id} value={ex.id}>
                            {ex.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-[16px] font-bold text-[#101014]">
                  <Users className="h-4 w-4 text-[#4169E1]" /> Unassigned Leads ({data.unassignedLeads.length})
                </h2>
                <button
                  type="button"
                  onClick={() => goToLeads({ ownerId: "UNASSIGNED" })}
                  className="text-[13px] font-bold text-[#4169E1] hover:underline"
                >
                  View all →
                </button>
              </div>
              {data.unassignedLeads.length === 0 ? (
                <EmptyState
                  title="Zero unassigned leads"
                  description="Every incoming lead has been assigned to an executive."
                />
              ) : (
                <div className="divide-y divide-[#D0D1DB]">
                  {data.unassignedLeads.map((lead) => (
                    <div key={lead.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <Link
                          to={`/crm/leads/${lead.id}`}
                          className="text-[14px] font-bold text-[#101014] hover:text-[#4169E1] hover:underline"
                        >
                          {lead.name}
                        </Link>
                        <p className="text-[12px] text-[#3D3D47]">
                          {lead.configuration} • {lead.budgetText} • {lead.source}
                        </p>
                      </div>
                      <select
                        aria-label={`Assign unassigned lead ${lead.name}`}
                        defaultValue=""
                        disabled={assignMutation.isPending}
                        onChange={(e) => {
                          if (!e.target.value) return;
                          assignMutation.mutate({ leadId: lead.id, ownerId: e.target.value });
                        }}
                        className="h-9 rounded-[8px] border border-[#4169E1] bg-white px-2.5 text-[13px] font-semibold text-[#101014] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4169E1]"
                      >
                        <option value="">Assign to executive...</option>
                        {data.filterOptions.executives.map((ex) => (
                          <option key={ex.id} value={ex.id}>
                            {ex.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          {/* Lost-lead reasons breakdown */}
          {data.lostReasons && (
            <Card className="space-y-4">
              <h2 className="text-[16px] font-bold text-[#101014]">Lost-Lead Reasons</h2>
              {data.lostReasons.length === 0 ? (
                <EmptyState
                  title="No lost leads in this period"
                  description="When leads are marked Lost, reasons will appear here for coaching and funnel improvement."
                />
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {data.lostReasons.map((lr) => (
                    <button
                      key={lr.reason}
                      type="button"
                      onClick={() => goToLeads({ stage: "LOST" })}
                      className="flex items-center justify-between rounded-[10px] border border-[#D0D1DB] bg-[#F4F5F7] px-4 py-3 text-left transition-colors hover:border-[#4169E1]"
                    >
                      <span className="text-[13px] font-semibold text-[#101014]">
                        {LOST_REASON_LABELS[lr.reason as LostReason] ??
                          (lr.reason === "UNSPECIFIED" ? "Unspecified" : lr.reason)}
                      </span>
                      <Badge tone="danger">{lr.count}</Badge>
                    </button>
                  ))}
                </div>
              )}
            </Card>
          )}

          {/* Overdue Follow-Ups by Executive */}
          <Card className="space-y-4">
            <h2 className="flex items-center gap-2 text-[16px] font-bold text-[#101014]">
              <AlertCircle className="h-4 w-4 text-[#C93B3B]" /> Overdue Follow-ups by Executive
            </h2>
            {data.overdueByExecutive.length === 0 ? (
              <EmptyState title="No overdue follow-ups" description="Your team is on schedule." />
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {data.overdueByExecutive.map((group) => (
                  <div
                    key={group.executiveId}
                    className="min-w-0 overflow-hidden rounded-[12px] border border-[#F5C2C2] bg-[#FDECEC]/50 p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <p className="font-bold text-[#101014]">{group.executiveName}</p>
                      <Badge tone="danger">{group.count} overdue</Badge>
                    </div>
                    <ul className="space-y-1.5 text-[13px]">
                      {group.items.map((item) => (
                        <li key={item.id} className="flex items-center justify-between gap-2">
                          <Link
                            to={`/crm/leads/${item.leadId}`}
                            className="font-medium text-[#101014] hover:underline truncate"
                          >
                            {item.title}
                          </Link>
                          <span className="shrink-0 text-[12px] text-[#A82C2C]">
                            {new Date(item.dueAt).toLocaleDateString("en-IN", {
                              timeZone: "Asia/Kolkata",
                              day: "numeric",
                              month: "short",
                            })}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Per-Executive Performance Table */}
          <Card className="space-y-4">
            <h2 className="text-[16px] font-bold text-[#101014]">Team Executive Performance</h2>
            {data.executiveTable.length === 0 ? (
              <EmptyState
                title="No executives on your team yet"
                description="Ask an Admin to assign executives to your manager account."
              />
            ) : (
              <Table>
                <thead className="bg-[#F4F5F7] text-[13px] font-semibold text-[#3D3D47]">
                  <tr>
                    <th className="px-4 py-3">Executive</th>
                    <th className="px-4 py-3">Assigned</th>
                    <th className="px-4 py-3">Contacted</th>
                    <th className="px-4 py-3">Visits</th>
                    <th className="px-4 py-3">Conversion Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D0D1DB]">
                  {data.executiveTable.map((row) => (
                    <tr key={row.id} className="hover:bg-[#F4F5F7]/60">
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => goToLeads({ ownerId: row.id })}
                          className="font-bold text-[#101014] hover:text-[#4169E1] hover:underline"
                        >
                          {row.name}
                        </button>
                        <p className="text-[12px] text-[#3D3D47]">{row.email}</p>
                      </td>
                      <td className="px-4 py-3 font-semibold">{row.assigned}</td>
                      <td className="px-4 py-3">{row.contacted}</td>
                      <td className="px-4 py-3">{row.visits}</td>
                      <td className="px-4 py-3 font-bold text-[#101014]">
                        {row.conversionRate === null ? "—" : `${row.conversionRate}%`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
