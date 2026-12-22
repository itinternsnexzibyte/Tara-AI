import React from "react";
import { useQuery } from "@tanstack/react-query";
import { BarChart3, Bot, Megaphone, ShieldCheck } from "lucide-react";
import { formatPriceInr } from "@tara/shared";
import { Badge, Card, EmptyState, ErrorState, Skeleton, Table } from "@tara/ui";
import { apiFetch } from "../../lib/api.js";

export function InsightsDashboardPage() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["crm-insights"],
    queryFn: () =>
      apiFetch<{
        businessOverview: {
          totalLeads: number;
          newLeads: number;
          aiEngaged: number;
          qualified: number;
          followUpsDue: number;
          visits: number;
          converted: number;
          lost: number;
        };
        marketing: Array<{
          id: string;
          name: string;
          channel: string;
          leadsCount: number;
          qualifiedRate: number | null;
          conversionRate: number | null;
          spendPaise: number | null;
          cplPaise: number | null;
        }>;
        aiAgent: {
          conversations: number;
          handedOffConversations: number;
          escalationRate: number | null;
          callsLogged: number;
          pendingFollowUps: number;
        };
      }>("/api/dashboard/insights"),
  });

  if (isLoading) return <Skeleton className="h-96" />;
  if (error || !data) {
    return <ErrorState message="Could not load insights dashboards." onRetry={() => refetch()} />;
  }

  const ov = data.businessOverview;
  const ai = data.aiAgent;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[30px] leading-[38px] font-semibold text-[#101014]">
          Business, Marketing &amp; AI Insights
        </h1>
        <p className="text-[14px] text-[#3D3D47]">
          Real database-backed overview across funnel stages, campaign ROI, and Tara AI automation.
        </p>
      </div>

      {/* Business Overview */}
      <Card className="space-y-4">
        <h2 className="flex items-center gap-2 text-[18px] font-bold text-[#101014]">
          <BarChart3 className="h-5 w-5 text-[#4169E1]" /> Business Overview
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ["Total Leads", ov.totalLeads],
            ["New", ov.newLeads],
            ["AI Engaged", ov.aiEngaged],
            ["Qualified", ov.qualified],
            ["Follow-ups Due", ov.followUpsDue],
            ["Site Visits", ov.visits],
            ["Converted", ov.converted],
            ["Lost", ov.lost],
          ].map(([label, val]) => (
            <div key={String(label)} className="rounded-[10px] border border-[#D0D1DB] bg-[#F4F5F7] p-4">
              <p className="text-[12px] font-semibold text-[#3D3D47]">{label}</p>
              <p className="mt-1 font-display text-[24px] font-semibold text-[#101014]">{val}</p>
            </div>
          ))}
        </div>
      </Card>

      {/* AI Agent Performance */}
      <Card className="space-y-4">
        <h2 className="flex items-center gap-2 text-[18px] font-bold text-[#101014]">
          <Bot className="h-5 w-5 text-[#4169E1]" /> Tara AI Agent Performance
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-[10px] border border-[#D0D1DB] bg-[#F4F5F7] p-4">
            <p className="text-[12px] font-semibold text-[#3D3D47]">Conversations</p>
            <p className="mt-1 font-display text-[24px] font-semibold text-[#101014]">
              {ai.conversations}
            </p>
          </div>
          <div className="rounded-[10px] border border-[#D0D1DB] bg-[#F4F5F7] p-4">
            <p className="text-[12px] font-semibold text-[#3D3D47]">Handed Off to Human</p>
            <p className="mt-1 font-display text-[24px] font-semibold text-[#101014]">
              {ai.handedOffConversations}
            </p>
          </div>
          <div className="rounded-[10px] border border-[#D0D1DB] bg-[#F4F5F7] p-4">
            <p className="text-[12px] font-semibold text-[#3D3D47]">Escalation Rate</p>
            <p className="mt-1 font-display text-[24px] font-semibold text-[#101014]">
              {ai.escalationRate === null ? "Not available" : `${ai.escalationRate}%`}
            </p>
          </div>
          <div className="rounded-[10px] border border-[#D0D1DB] bg-[#F4F5F7] p-4">
            <p className="text-[12px] font-semibold text-[#3D3D47]">Calls Logged</p>
            <p className="mt-1 font-display text-[24px] font-semibold text-[#101014]">
              {ai.callsLogged}
            </p>
          </div>
        </div>
      </Card>

      {/* Marketing ROI */}
      <Card className="space-y-4">
        <h2 className="flex items-center gap-2 text-[18px] font-bold text-[#101014]">
          <Megaphone className="h-5 w-5 text-[#4169E1]" /> Marketing Campaign ROI
        </h2>
        {data.marketing.length === 0 ? (
          <EmptyState
            title="No campaigns recorded"
            description="Create a campaign in Marketing to track spend, CPL, qualified rate, and conversions."
          />
        ) : (
          <Table>
            <thead className="bg-[#F4F5F7] text-[13px] font-semibold text-[#3D3D47]">
              <tr>
                <th className="px-4 py-3">Campaign</th>
                <th className="px-4 py-3">Channel</th>
                <th className="px-4 py-3">Leads</th>
                <th className="px-4 py-3">Spend</th>
                <th className="px-4 py-3">CPL</th>
                <th className="px-4 py-3">Qualified %</th>
                <th className="px-4 py-3">Conversion %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D0D1DB]">
              {data.marketing.map((m) => (
                <tr key={m.id}>
                  <td className="px-4 py-3 font-bold text-[#101014]">{m.name}</td>
                  <td className="px-4 py-3">
                    <Badge tone="neutral">{m.channel}</Badge>
                  </td>
                  <td className="px-4 py-3 font-semibold">{m.leadsCount}</td>
                  <td className="px-4 py-3">
                    {m.spendPaise === null ? "Not available" : formatPriceInr(m.spendPaise)}
                  </td>
                  <td className="px-4 py-3">
                    {m.cplPaise === null ? "Not available" : formatPriceInr(m.cplPaise)}
                  </td>
                  <td className="px-4 py-3">
                    {m.qualifiedRate === null ? "—" : `${m.qualifiedRate}%`}
                  </td>
                  <td className="px-4 py-3">
                    {m.conversionRate === null ? "—" : `${m.conversionRate}%`}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
        <p className="flex items-center gap-1.5 text-[12px] text-[#52635F]">
          <ShieldCheck className="h-4 w-4 text-[#0F4C45]" /> Unset spend/cost fields display
          &ldquo;Not available&rdquo; instead of zero.
        </p>
      </Card>
    </div>
  );
}
