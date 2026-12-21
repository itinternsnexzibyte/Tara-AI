import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BarChart3,
  Bot,
  Check,
  Copy,
  ExternalLink,
  Layers,
  Megaphone,
  ShieldCheck,
  X,
} from "lucide-react";
import { formatPriceInr } from "@tara/shared";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  Select,
  Skeleton,
  Table,
} from "@tara/ui";
import { apiFetch } from "../../lib/api.js";

/* ================= HOLD REQUESTS APPROVAL QUEUE (/crm/holds) ================= */
export function HoldsConsolePage() {
  const qc = useQueryClient();
  const [notice, setNotice] = useState<string | null>(null);
  const [holdHours, setHoldHours] = useState("24");

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["crm-holds"],
    queryFn: () =>
      apiFetch<{
        items: Array<{
          id: string;
          unitId: string;
          projectId: string;
          requesterName: string;
          requesterPhone: string;
          status: string;
          expiresAt: string | null;
          reviewNote: string | null;
          createdAt: string;
        }>;
      }>("/api/holds"),
  });

  const reviewMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: "APPROVED" | "REJECTED" | "RELEASED" }) =>
      apiFetch(`/api/holds/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status, holdHours: Number(holdHours) || 24 }),
      }),
    onSuccess: (_res, vars) => {
      setNotice(`Hold request marked ${vars.status}. Unit inventory updated atomically.`);
      qc.invalidateQueries({ queryKey: ["crm-holds"] });
    },
    onError: (err) => setNotice(err instanceof Error ? err.message : "Could not update hold."),
  });

  if (isLoading) return <Skeleton className="h-72" />;
  if (error) return <ErrorState message="Could not load hold requests." onRetry={() => refetch()} />;

  const items = data?.items ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[30px] leading-[38px] font-semibold text-[#101014]">
            Unit Hold Approvals
          </h1>
          <p className="text-[14px] text-[#3D3D47]">
            Approve customer hold requests from the Live Unit Map. Approved holds set units to
            RESERVED and expire automatically.
          </p>
        </div>
        <div className="w-40">
          <Input
            label="Default Hold (hrs)"
            type="number"
            min={1}
            max={168}
            value={holdHours}
            onChange={(e) => setHoldHours(e.target.value)}
          />
        </div>
      </div>

      {notice && (
        <div className="rounded-[10px] border border-[#4169E1]/30 bg-[#EEF2FF] px-4 py-3 text-[13px] font-medium text-[#101014]">
          {notice}
        </div>
      )}

      {items.length === 0 ? (
        <EmptyState
          title="No hold requests yet"
          description="When buyers click Request Hold on any project's Live Unit Map, requests appear here for approval."
        />
      ) : (
        <Table>
          <thead className="bg-[#F4F5F7] text-[13px] font-semibold text-[#3D3D47]">
            <tr>
              <th className="px-4 py-3">Requester</th>
              <th className="px-4 py-3">Unit ID</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Expires (IST)</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#D0D1DB]">
            {items.map((h) => (
              <tr key={h.id}>
                <td className="px-4 py-3">
                  <p className="font-bold text-[#101014]">{h.requesterName}</p>
                  <p className="text-[12px] text-[#3D3D47]">{h.requesterPhone}</p>
                </td>
                <td className="px-4 py-3 font-mono text-[12px] text-[#3D3D47]">
                  {h.unitId.slice(-8)}
                </td>
                <td className="px-4 py-3">
                  <Badge
                    tone={
                      h.status === "APPROVED"
                        ? "teal"
                        : h.status === "PENDING"
                          ? "warm"
                          : "neutral"
                    }
                  >
                    {h.status}
                  </Badge>
                </td>
                <td className="px-4 py-3 text-[13px] text-[#3D3D47]">
                  {h.expiresAt
                    ? new Date(h.expiresAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })
                    : "—"}
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-2">
                    {h.status === "PENDING" && (
                      <>
                        <Button
                          size="sm"
                          leftIcon={<Check className="h-3.5 w-3.5" />}
                          loading={reviewMutation.isPending}
                          onClick={() => reviewMutation.mutate({ id: h.id, status: "APPROVED" })}
                        >
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          leftIcon={<X className="h-3.5 w-3.5" />}
                          onClick={() => reviewMutation.mutate({ id: h.id, status: "REJECTED" })}
                        >
                          Reject
                        </Button>
                      </>
                    )}
                    {h.status === "APPROVED" && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => reviewMutation.mutate({ id: h.id, status: "RELEASED" })}
                      >
                        Release Unit
                      </Button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </div>
  );
}

/* ================= LANDING PAGE BUILDER (/crm/landing-pages) ================= */
export function LandingPagesConsolePage() {
  const qc = useQueryClient();
  const [slug, setSlug] = useState("");
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [projectId, setProjectId] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const { data: pages, isLoading } = useQuery({
    queryKey: ["crm-landing-pages"],
    queryFn: () =>
      apiFetch<{
        items: Array<{
          id: string;
          slug: string;
          trackingId: string;
          title: string;
          projectId: string;
          videoUrl: string | null;
          viewsCount: number;
          enquiriesCount: number;
          active: boolean;
        }>;
      }>("/api/landing-pages"),
  });

  const { data: projects } = useQuery({
    queryKey: ["crm-lp-projects"],
    queryFn: () => apiFetch<{ items: Array<{ id: string; name: string }> }>("/api/projects"),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiFetch<{ page: { slug: string; trackingId: string } }>("/api/landing-pages", {
        method: "POST",
        body: JSON.stringify({
          slug: slug.trim().toLowerCase().replace(/[^a-z0-9-]+/g, "-"),
          title: title.trim(),
          subtitle: subtitle.trim() || undefined,
          projectId: projectId || projects?.items[0]?.id,
          videoUrl: videoUrl.trim() || undefined,
        }),
      }),
    onSuccess: (res) => {
      setNotice(`Landing page created: /lp/${res.page.slug} (${res.page.trackingId})`);
      setSlug("");
      setTitle("");
      setSubtitle("");
      setVideoUrl("");
      qc.invalidateQueries({ queryKey: ["crm-landing-pages"] });
    },
    onError: (err) => setNotice(err instanceof Error ? err.message : "Could not create page."),
  });

  if (isLoading) return <Skeleton className="h-72" />;

  const origin = typeof window !== "undefined" ? window.location.origin : "";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[30px] leading-[38px] font-semibold text-[#101014]">
          Campaign Landing Page Builder
        </h1>
        <p className="text-[14px] text-[#3D3D47]">
          Publish tracked project landing pages with unique tracking IDs, client walkthrough video
          links, and automatic enquiry attribution.
        </p>
      </div>

      {notice && (
        <div className="rounded-[10px] border border-[#4169E1]/30 bg-[#EEF2FF] px-4 py-3 text-[13px] font-medium text-[#101014]">
          {notice}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5 space-y-4">
          <div className="flex items-center gap-2">
            <Layers className="h-5 w-5 text-[#4169E1]" />
            <h2 className="text-[18px] font-bold text-[#101014]">Create Landing Page</h2>
          </div>
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              createMutation.mutate();
            }}
          >
            <Input
              label="URL slug (e.g. kokapet-festive-offer)"
              required
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
            />
            <Input
              label="Headline"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <Input
              label="Subtitle"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
            />
            <Select
              label="Project"
              value={projectId || projects?.items[0]?.id || ""}
              onChange={(e) => setProjectId(e.target.value)}
            >
              {projects?.items.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
            <Input
              label="Walkthrough video URL (optional)"
              placeholder="https://youtube.com/..."
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
            />
            <Button type="submit" loading={createMutation.isPending} className="w-full">
              Publish Tracked Page
            </Button>
          </form>
        </Card>

        <Card className="lg:col-span-7 space-y-4">
          <h2 className="text-[18px] font-bold text-[#101014]">Active Landing Pages</h2>
          {!pages?.items.length ? (
            <EmptyState
              title="No landing pages published yet"
              description="Create your first campaign page on the left to generate a unique tracking ID."
            />
          ) : (
            <div className="space-y-3">
              {pages.items.map((lp) => {
                const fullUrl = `${origin}/lp/${lp.slug}`;
                return (
                  <div
                    key={lp.id}
                    className="rounded-[12px] border border-[#D0D1DB] p-4 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-bold text-[#101014]">{lp.title}</p>
                        <Badge tone="teal">{lp.trackingId}</Badge>
                      </div>
                      <p className="mt-0.5 font-mono text-[12px] text-[#3D3D47]">/lp/{lp.slug}</p>
                      <p className="mt-1 text-[12px] text-[#52635F]">
                        Views: <strong>{lp.viewsCount}</strong> • Enquiries:{" "}
                        <strong>{lp.enquiriesCount}</strong>
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        leftIcon={<Copy className="h-3.5 w-3.5" />}
                        onClick={() => {
                          navigator.clipboard?.writeText(fullUrl);
                          setCopiedId(lp.id);
                          setTimeout(() => setCopiedId(null), 1500);
                        }}
                      >
                        {copiedId === lp.id ? "Copied" : "Copy"}
                      </Button>
                      <a href={fullUrl} target="_blank" rel="noreferrer">
                        <Button size="sm" rightIcon={<ExternalLink className="h-3.5 w-3.5" />}>
                          Open
                        </Button>
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

/* ================= BUSINESS OVERVIEW, MARKETING ROI & AI AGENT INSIGHTS (/crm/insights) ================= */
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
