import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, CalendarCheck, PhoneCall, ShieldAlert } from "lucide-react";
import {
  getLeadTemperature,
  LEAD_PRIORITIES,
  LEAD_STAGES,
  LEAD_STAGE_LABELS,
  LOST_REASONS,
  LOST_REASON_LABELS,
} from "@tara/shared";
import { Badge, Button, Card, ErrorState, Input, Select, Skeleton, Textarea } from "@tara/ui";
import { useAuth } from "../../context/AuthContext.js";
import { apiFetch } from "../../lib/api.js";

interface LeadDetail {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  source: string;
  stage: string;
  score: number;
  scoreReason: string | null;
  preferredLocation: string | null;
  configuration: string | null;
  budgetText: string | null;
  timeline: string | null;
  aiSummary: string | null;
  optedOut: boolean;
  ownerId: string | null;
  projectId: string | null;
  project: { id: string; name: string } | null;
  owner: { id: string; name: string; role: string } | null;
  activities: Array<{
    id: string;
    type: string;
    actor: string;
    payloadJson: string;
    createdAt: string;
  }>;
  followUps: Array<{ id: string; title: string; dueAt: string; status: string }>;
  siteVisits: Array<{
    id: string;
    slotAt: string;
    status: string;
    project: { name: string };
  }>;
}

export function LeadDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const qc = useQueryClient();
  const [note, setNote] = useState("");
  const [visitDate, setVisitDate] = useState(() => {
    const d = new Date(Date.now() + 2 * 86_400_000);
    return d.toISOString().slice(0, 16);
  });
  const [notice, setNotice] = useState<string | null>(null);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["crm-lead", id],
    queryFn: () => apiFetch<{ lead: LeadDetail }>(`/api/leads/${id}`),
    enabled: Boolean(id),
  });

  const { data: usersData } = useQuery({
    queryKey: ["crm-users"],
    queryFn: () => apiFetch<{ items: Array<{ id: string; name: string; role: string }> }>("/api/auth/users"),
  });

  const { data: projectsData } = useQuery({
    queryKey: ["crm-projects-mini"],
    queryFn: () => apiFetch<{ items: Array<{ id: string; name: string }> }>("/api/projects"),
  });

  const patchMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      apiFetch(`/api/leads/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
    onSuccess: () => {
      setNote("");
      qc.invalidateQueries({ queryKey: ["crm-lead", id] });
      qc.invalidateQueries({ queryKey: ["crm-leads"] });
      qc.invalidateQueries({ queryKey: ["crm-pipeline"] });
      qc.invalidateQueries({ queryKey: ["crm-overview"] });
    },
  });

  const callMutation = useMutation({
    mutationFn: () =>
      apiFetch<{ call: { status: string; outcome: string } }>("/api/calls", {
        method: "POST",
        body: JSON.stringify({ leadId: id, language: "en" }),
      }),
    onSuccess: (res) => {
      setNotice(`Call recorded (${res.call.status}): ${res.call.outcome}`);
      qc.invalidateQueries({ queryKey: ["crm-lead", id] });
    },
    onError: (err) => setNotice(err instanceof Error ? err.message : "Could not queue call."),
  });

  const visitMutation = useMutation({
    mutationFn: () => {
      const targetProjectId = data?.lead.projectId || projectsData?.items[0]?.id;
      return apiFetch("/api/site-visits", {
        method: "POST",
        body: JSON.stringify({
          leadId: id,
          projectId: targetProjectId,
          slotAt: new Date(visitDate).toISOString(),
        }),
      });
    },
    onSuccess: () => {
      setNotice("Site visit scheduled and stage updated.");
      qc.invalidateQueries({ queryKey: ["crm-lead", id] });
      qc.invalidateQueries({ queryKey: ["crm-visits"] });
    },
    onError: (err) => setNotice(err instanceof Error ? err.message : "Could not schedule visit."),
  });

  if (isLoading) return <Skeleton className="h-[460px]" />;
  if (error || !data?.lead) {
    return (
      <ErrorState
        title="Lead unavailable"
        message={error instanceof Error ? error.message : "Could not load lead profile."}
        onRetry={() => refetch()}
      />
    );
  }

  const lead = data.lead;
  const temp = getLeadTemperature(lead.score);

  return (
    <div className="space-y-6">
      <Link
        to="/crm/leads"
        className="inline-flex items-center gap-1.5 text-[14px] font-medium text-[#0F4C45] hover:underline"
      >
        <ArrowLeft className="h-4 w-4" /> Back to leads
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-[30px] leading-[38px] font-semibold text-[#0A302C]">
              {lead.name}
            </h1>
            <Badge tone={temp === "Hot" ? "hot" : temp === "Warm" ? "warm" : "cold"}>
              {temp} ({lead.score})
            </Badge>
            {lead.optedOut && <Badge tone="danger">Opted out</Badge>}
          </div>
          <p className="mt-1 text-[14px] text-[#52635F]">
            {lead.phone} {lead.email ? `• ${lead.email}` : ""} • Source: {lead.source}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            leftIcon={<PhoneCall className="h-4 w-4" />}
            disabled={lead.optedOut}
            loading={callMutation.isPending}
            onClick={() => callMutation.mutate()}
          >
            Call {lead.name.split(" ")[0]}
          </Button>
          <Button
            variant="destructive"
            leftIcon={<ShieldAlert className="h-4 w-4" />}
            disabled={lead.optedOut}
            onClick={() => patchMutation.mutate({ optedOut: true })}
          >
            {lead.optedOut ? "Opted out" : "Mark opt-out"}
          </Button>
        </div>
      </div>

      {notice && (
        <div className="rounded-[10px] border border-[#C8DBD0] bg-[#DDE8E2]/60 px-4 py-3 text-[14px] text-[#0A302C]">
          {notice}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left profile cards */}
        <div className="lg:col-span-5 space-y-5">
          <Card className="space-y-4">
            <h2 className="text-[16px] font-bold text-[#0A302C]">Lead details</h2>
            <div className="grid gap-3 text-[14px]">
              <div className="flex justify-between border-b border-[#D5DDD9] pb-2">
                <span className="text-[#52635F]">Wants</span>
                <span className="font-semibold">
                  {lead.configuration || "—"}, {lead.preferredLocation || "Hyderabad"}
                </span>
              </div>
              <div className="flex justify-between border-b border-[#D5DDD9] pb-2">
                <span className="text-[#52635F]">Budget</span>
                <span className="font-semibold">{lead.budgetText || "Not specified"}</span>
              </div>
              <div className="flex justify-between border-b border-[#D5DDD9] pb-2">
                <span className="text-[#52635F]">Timeline</span>
                <span className="font-semibold">{lead.timeline || "Not specified"}</span>
              </div>
              <div className="flex justify-between pb-1">
                <span className="text-[#52635F]">Score reason</span>
                <span className="text-right text-[13px] text-[#0F4C45]">
                  {lead.scoreReason || "Initial enquiry"}
                </span>
              </div>
            </div>

            {lead.aiSummary && (
              <div className="rounded-[10px] bg-[#DDE8E2]/60 p-3.5 text-[14px] text-[#0A302C]">
                <p className="text-[12px] font-bold uppercase tracking-wide text-[#0F4C45]">
                  Tara AI Summary
                </p>
                <p className="mt-1">{lead.aiSummary}</p>
              </div>
            )}

            <Select
              label="Pipeline stage"
              value={lead.stage}
              onChange={(e) => patchMutation.mutate({ stage: e.target.value })}
            >
              {LEAD_STAGES.map((s) => (
                <option key={s} value={s}>
                  {LEAD_STAGE_LABELS[s]}
                </option>
              ))}
            </Select>

            {lead.stage === "LOST" && (
              <Select
                label="Lost reason"
                value={(lead as { lostReason?: string | null }).lostReason || "OTHER"}
                onChange={(e) => patchMutation.mutate({ lostReason: e.target.value })}
              >
                {LOST_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {LOST_REASON_LABELS[r]}
                  </option>
                ))}
              </Select>
            )}

            <Select
              label="Priority"
              value={(lead as { priority?: string }).priority || "NORMAL"}
              onChange={(e) => patchMutation.mutate({ priority: e.target.value })}
            >
              {LEAD_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </Select>

            <div className="flex flex-wrap gap-2 pt-1">
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  patchMutation.mutate({
                    dndRegistered: !(lead as { dndRegistered?: boolean }).dndRegistered,
                  })
                }
              >
                {(lead as { dndRegistered?: boolean }).dndRegistered ? "DND: Active" : "Mark DND"}
              </Button>
              <Button
                variant="destructive"
                size="sm"
                onClick={() => patchMutation.mutate({ archived: true })}
              >
                Archive Lead
              </Button>
            </div>

            {user?.role !== "EXECUTIVE" && usersData && (
              <Select
                label="Assigned owner"
                value={lead.ownerId || ""}
                onChange={(e) => patchMutation.mutate({ ownerId: e.target.value || null })}
              >
                <option value="">Unassigned</option>
                {usersData.items.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.role})
                  </option>
                ))}
              </Select>
            )}
          </Card>

          <Card className="space-y-3">
            <h2 className="text-[16px] font-bold text-[#0A302C]">Schedule site visit</h2>
            <Input
              label="Date & time"
              type="datetime-local"
              value={visitDate}
              onChange={(e) => setVisitDate(e.target.value)}
            />
            <Button
              variant="secondary"
              className="w-full"
              leftIcon={<CalendarCheck className="h-4 w-4" />}
              loading={visitMutation.isPending}
              onClick={() => visitMutation.mutate()}
            >
              Schedule visit
            </Button>
          </Card>
        </div>

        {/* Right timeline + add note */}
        <div className="lg:col-span-7 space-y-5">
          <Card>
            <h2 className="text-[16px] font-bold text-[#0A302C] mb-3">Add activity note</h2>
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                if (!note.trim()) return;
                patchMutation.mutate({ note });
              }}
            >
              <Textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Record call outcome, customer preference, or negotiation details..."
              />
              <Button type="submit" size="sm" loading={patchMutation.isPending}>
                Save note
              </Button>
            </form>
          </Card>

          <Card>
            <h2 className="text-[16px] font-bold text-[#0A302C] mb-4">
              Chronological activity timeline
            </h2>
            <div className="space-y-4">
              {lead.activities.map((act) => {
                let detail = "";
                try {
                  const p = JSON.parse(act.payloadJson) as Record<string, unknown>;
                  if (p.from && p.to) detail = `Moved from ${p.from} → ${p.to}`;
                  else if (p.text) detail = String(p.text);
                  else if (p.project) detail = `Site visit for ${p.project}`;
                  else if (p.source) detail = `Source: ${p.source}`;
                  else detail = act.payloadJson;
                } catch {
                  detail = act.payloadJson;
                }
                return (
                  <div
                    key={act.id}
                    className="flex items-start justify-between gap-4 border-l-2 border-[#0F4C45] pl-4 py-1"
                  >
                    <div>
                      <p className="text-[14px] font-bold text-[#0A302C]">
                        {act.type.replace(/_/g, " ")}
                      </p>
                      <p className="text-[13px] text-[#52635F]">{detail}</p>
                      <p className="mt-0.5 text-[12px] text-[#52635F]">By {act.actor}</p>
                    </div>
                    <time className="shrink-0 text-[12px] text-[#52635F]">
                      {new Date(act.createdAt).toLocaleString("en-IN", {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </time>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
