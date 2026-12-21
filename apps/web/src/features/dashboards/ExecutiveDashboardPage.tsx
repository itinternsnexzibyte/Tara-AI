import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  CalendarCheck,
  Check,
  Clock,
  MessageCircle,
  PhoneCall,
  StickyNote,
} from "lucide-react";
import { LEAD_STAGES, LEAD_STAGE_LABELS } from "@tara/shared";
import {
  Badge,
  Button,
  Card,
  Dialog,
  EmptyState,
  ErrorState,
  Input,
  Skeleton,
  Textarea,
} from "@tara/ui";
import { DashboardFilterBar } from "../../components/DashboardFilterBar.js";
import { apiFetch } from "../../lib/api.js";

interface ExecLead {
  id: string;
  name: string;
  phone: string;
  stage: string;
  score: number;
  temperature: "Hot" | "Warm" | "Cold";
  aiSummary: string;
  budgetText: string;
  preferredLocation: string;
  configuration: string;
  projectId: string | null;
  projectName: string | null;
  nextStep: string;
  optedOut: boolean;
  hasConsent: boolean;
}

interface ExecutiveDashboardData {
  timezone: string;
  todayIst: string;
  summary: {
    assigned: number;
    overdueCount: number;
    todayCount: number;
    conversionRate: number | null;
  };
  overdueItems: Array<{
    id: string;
    kind: "FOLLOW_UP" | "SITE_VISIT";
    title: string;
    dueAt: string;
    leadId: string;
    leadName: string;
    channel: string;
  }>;
  today: {
    calls: Array<{ id: string; leadId: string; leadName: string; status: string; outcome: string | null }>;
    followUps: Array<{ id: string; title: string; dueAt: string; leadId: string; leadName: string; channel: string }>;
    visits: Array<{ id: string; leadId: string; leadName: string; projectName: string; slotAt: string; status: string }>;
  };
  leads: {
    hot: ExecLead[];
    warm: ExecLead[];
    cold: ExecLead[];
  };
  filterOptions: { projects: Array<{ id: string; name: string }> };
}

export function ExecutiveDashboardPage() {
  const qc = useQueryClient();
  const [searchParams] = useSearchParams();
  const queryStr = searchParams.toString();

  const [notice, setNotice] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"hot" | "warm" | "cold">("hot");
  const [noteLead, setNoteLead] = useState<ExecLead | null>(null);
  const [noteText, setNoteText] = useState("");
  const [waLead, setWaLead] = useState<ExecLead | null>(null);
  const [waChannel, setWaChannel] = useState<"WHATSAPP" | "SMS">("WHATSAPP");
  const [waText, setWaText] = useState("");
  const [visitLead, setVisitLead] = useState<ExecLead | null>(null);
  const [visitSlot, setVisitSlot] = useState(() =>
    new Date(Date.now() + 24 * 3_600_000).toISOString().slice(0, 16)
  );

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["dashboard-executive", queryStr],
    queryFn: () =>
      apiFetch<ExecutiveDashboardData>(
        `/api/dashboard/executive${queryStr ? `?${queryStr}` : ""}`
      ),
  });

  function refreshAll() {
    qc.invalidateQueries({ queryKey: ["dashboard-executive"] });
    qc.invalidateQueries({ queryKey: ["crm-leads"] });
  }

  const completeFollowUp = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/follow-ups/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "COMPLETED", outcome: "Completed from My Day" }),
      }),
    onSuccess: () => {
      setNotice("Follow-up marked completed.");
      refreshAll();
    },
  });

  const callLead = useMutation({
    mutationFn: (lead: ExecLead) => {
      if (lead.optedOut) throw new Error("Cannot call an opted-out lead.");
      if (!lead.hasConsent) throw new Error("Customer consent is required before calling.");
      return apiFetch<{ call: { status: string; outcome: string } }>("/api/calls", {
        method: "POST",
        body: JSON.stringify({ leadId: lead.id, language: "en" }),
      });
    },
    onSuccess: (res) => {
      setNotice(`Call logged (${res.call.status}): ${res.call.outcome}`);
      refreshAll();
    },
    onError: (err) => setNotice(err instanceof Error ? err.message : "Could not initiate call."),
  });

  const sendWhatsApp = useMutation({
    mutationFn: () => {
      if (!waLead) throw new Error("No lead selected.");
      if (waLead.optedOut) throw new Error("Cannot message an opted-out lead.");
      if (!waLead.hasConsent) throw new Error("Customer consent is required before messaging.");
      return apiFetch<{ provider: { status: string; error?: string } }>("/api/whatsapp/send", {
        method: "POST",
        body: JSON.stringify({ leadId: waLead.id, message: waText, channel: waChannel }),
      });
    },
    onSuccess: (res) => {
      const label = waChannel === "SMS" ? "SMS" : "WhatsApp";
      setWaLead(null);
      setWaText("");
      setNotice(
        res.provider.status === "SENT"
          ? `${label} message sent and logged.`
          : `${label} logged (${res.provider.status}): ${res.provider.error || "Check provider config."}`
      );
      refreshAll();
    },
    onError: (err) => setNotice(err instanceof Error ? err.message : "Could not send WhatsApp."),
  });

  const updateLead = useMutation({
    mutationFn: ({ leadId, payload }: { leadId: string; payload: Record<string, unknown> }) =>
      apiFetch(`/api/leads/${leadId}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      setNoteLead(null);
      setNoteText("");
      setNotice("Lead updated.");
      refreshAll();
    },
    onError: (err) => setNotice(err instanceof Error ? err.message : "Could not update lead."),
  });

  const scheduleVisit = useMutation({
    mutationFn: () => {
      if (!visitLead) throw new Error("No lead selected.");
      const targetProjectId = visitLead.projectId || data?.filterOptions.projects[0]?.id;
      if (!targetProjectId) throw new Error("No project available.");
      return apiFetch("/api/site-visits", {
        method: "POST",
        body: JSON.stringify({
          leadId: visitLead.id,
          projectId: targetProjectId,
          slotAt: new Date(visitSlot).toISOString(),
        }),
      });
    },
    onSuccess: () => {
      setVisitLead(null);
      setNotice("Site visit scheduled and lead moved to Site visit.");
      refreshAll();
    },
    onError: (err) => setNotice(err instanceof Error ? err.message : "Could not schedule visit."),
  });

  const visibleLeads = data ? data.leads[activeTab] : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-[30px] leading-[38px] font-semibold text-[#101014]">
            My Day
          </h1>
          <p className="text-[14px] text-[#3D3D47]">
            Overdue tasks first, followed by today&apos;s calls, follow-ups, visits, and your leads
            {data ? ` (${data.todayIst} IST)` : ""}.
          </p>
        </div>
        {data && (
          <div className="flex flex-wrap gap-2">
            <Badge tone="danger">{data.summary.overdueCount} overdue</Badge>
            <Badge tone="teal">{data.summary.todayCount} today</Badge>
            <Badge tone="neutral">
              Conv: {data.summary.conversionRate === null ? "—" : `${data.summary.conversionRate}%`}
            </Badge>
          </div>
        )}
      </div>

      <DashboardFilterBar projects={data?.filterOptions.projects ?? []} />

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
          <Skeleton className="h-32" />
          <Skeleton className="h-64" />
        </div>
      ) : error || !data ? (
        <ErrorState
          title="Could not load My Day"
          message={error instanceof Error ? error.message : "Please try again."}
          onRetry={() => refetch()}
        />
      ) : (
        <>
          {/* 1. OVERDUE ITEMS FIRST */}
          <Card className="border-[#F5C2C2] bg-[#FDECEC]/35 space-y-3">
            <h2 className="flex items-center gap-2 text-[16px] font-bold text-[#A82C2C]">
              <AlertCircle className="h-4 w-4" /> Overdue Items ({data.overdueItems.length})
            </h2>
            {data.overdueItems.length === 0 ? (
              <p className="text-[14px] text-[#3D3D47]">No overdue tasks — you are caught up!</p>
            ) : (
              <div className="divide-y divide-[#F5C2C2]">
                {data.overdueItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-2.5"
                  >
                    <div>
                      <Link
                        to={`/crm/leads/${item.leadId}`}
                        className="text-[14px] font-bold text-[#101014] hover:underline"
                      >
                        {item.title}
                      </Link>
                      <p className="text-[12px] text-[#A82C2C]">
                        {item.leadName} • Due{" "}
                        {new Date(item.dueAt).toLocaleString("en-IN", {
                          timeZone: "Asia/Kolkata",
                          day: "numeric",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                    </div>
                    {item.kind === "FOLLOW_UP" && (
                      <Button
                        size="sm"
                        variant="secondary"
                        leftIcon={<Check className="h-3.5 w-3.5" />}
                        loading={completeFollowUp.isPending && completeFollowUp.variables === item.id}
                        onClick={() => completeFollowUp.mutate(item.id)}
                      >
                        Mark done
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* 2. TODAY'S CALLS, FOLLOW-UPS & VISITS */}
          <div className="grid gap-4 md:grid-cols-3">
            <Card className="space-y-3">
              <h2 className="flex items-center gap-2 text-[15px] font-bold text-[#101014]">
                <Clock className="h-4 w-4 text-[#4169E1]" /> Today&apos;s Follow-ups ({data.today.followUps.length})
              </h2>
              {data.today.followUps.length === 0 ? (
                <p className="text-[13px] text-[#3D3D47]">No remaining follow-ups today.</p>
              ) : (
                <div className="space-y-2.5">
                  {data.today.followUps.map((f) => (
                    <div key={f.id} className="rounded-[8px] border border-[#D0D1DB] p-2.5 text-[13px]">
                      <Link to={`/crm/leads/${f.leadId}`} className="font-bold text-[#101014] hover:underline">
                        {f.title}
                      </Link>
                      <div className="mt-1.5 flex items-center justify-between">
                        <span className="text-[12px] text-[#3D3D47]">
                          {new Date(f.dueAt).toLocaleTimeString("en-IN", {
                            timeZone: "Asia/Kolkata",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                        <Button size="sm" variant="secondary" onClick={() => completeFollowUp.mutate(f.id)}>
                          Done
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card className="space-y-3">
              <h2 className="flex items-center gap-2 text-[15px] font-bold text-[#101014]">
                <CalendarCheck className="h-4 w-4 text-[#4169E1]" /> Today&apos;s Visits ({data.today.visits.length})
              </h2>
              {data.today.visits.length === 0 ? (
                <p className="text-[13px] text-[#3D3D47]">No site visits scheduled today.</p>
              ) : (
                <div className="space-y-2.5">
                  {data.today.visits.map((v) => (
                    <div key={v.id} className="rounded-[8px] border border-[#D0D1DB] p-2.5 text-[13px]">
                      <Link to={`/crm/leads/${v.leadId}`} className="font-bold text-[#101014] hover:underline">
                        {v.leadName}
                      </Link>
                      <p className="text-[12px] text-[#3D3D47]">
                        {v.projectName} •{" "}
                        {new Date(v.slotAt).toLocaleTimeString("en-IN", {
                          timeZone: "Asia/Kolkata",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card className="space-y-3">
              <h2 className="flex items-center gap-2 text-[15px] font-bold text-[#101014]">
                <PhoneCall className="h-4 w-4 text-[#4169E1]" /> Today&apos;s Calls ({data.today.calls.length})
              </h2>
              {data.today.calls.length === 0 ? (
                <p className="text-[13px] text-[#3D3D47]">No calls logged today yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {data.today.calls.map((c) => (
                    <div key={c.id} className="rounded-[8px] border border-[#D0D1DB] p-2.5 text-[13px]">
                      <Link to={`/crm/leads/${c.leadId}`} className="font-bold text-[#101014] hover:underline">
                        {c.leadName}
                      </Link>
                      <p className="text-[12px] text-[#3D3D47]">
                        {c.status} {c.outcome ? `• ${c.outcome}` : ""}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          {/* 3. MY HOT, WARM & COLD LEADS WITH INLINE ACTIONS */}
          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-[18px] font-bold text-[#101014]">My Leads</h2>
              <div className="flex gap-2" role="tablist" aria-label="Lead temperature">
                {(
                  [
                    { key: "hot", label: `Hot (${data.leads.hot.length})` },
                    { key: "warm", label: `Warm (${data.leads.warm.length})` },
                    { key: "cold", label: `Cold (${data.leads.cold.length})` },
                  ] as const
                ).map((t) => (
                  <Button
                    key={t.key}
                    size="sm"
                    variant={activeTab === t.key ? "primary" : "secondary"}
                    role="tab"
                    aria-selected={activeTab === t.key}
                    onClick={() => setActiveTab(t.key)}
                  >
                    {t.label}
                  </Button>
                ))}
              </div>
            </div>

            {visibleLeads.length === 0 ? (
              <EmptyState
                title={`No ${activeTab} leads`}
                description="Switch tabs or clear filters to see your other assigned leads."
              />
            ) : (
              <div className="grid gap-4 lg:grid-cols-2">
                {visibleLeads.map((lead) => {
                  const canContact = !lead.optedOut && lead.hasConsent;
                  return (
                    <div
                      key={lead.id}
                      className="rounded-[12px] border border-[#D0D1DB] bg-[#F4F5F7]/50 p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <Link
                            to={`/crm/leads/${lead.id}`}
                            className="text-[16px] font-bold text-[#101014] hover:text-[#4169E1] hover:underline"
                          >
                            {lead.name}
                          </Link>
                          <p className="text-[13px] text-[#3D3D47]">
                            {lead.configuration} • {lead.budgetText} • {lead.preferredLocation}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Badge tone={lead.temperature === "Hot" ? "hot" : lead.temperature === "Warm" ? "warm" : "cold"}>
                            {lead.temperature} ({lead.score})
                          </Badge>
                          {lead.optedOut && <Badge tone="danger">Opted out</Badge>}
                        </div>
                      </div>

                      <div className="rounded-[8px] bg-white border border-[#D0D1DB] p-3 text-[13px] text-[#101014]">
                        <p className="text-[11px] font-bold uppercase tracking-wide text-[#4169E1]">
                          TARA AI Summary
                        </p>
                        <p className="mt-1 text-[#3D3D47]">{lead.aiSummary}</p>
                        <p className="mt-1.5 text-[12px] font-semibold text-[#101014]">
                          Next step: {lead.nextStep}
                        </p>
                      </div>

                      {/* Working Actions Row (consent & opt-out checked) */}
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          size="sm"
                          disabled={!canContact}
                          title={!canContact ? "Consent required or lead opted out" : "Queue AI/Phone call"}
                          leftIcon={<PhoneCall className="h-3.5 w-3.5" />}
                          loading={callLead.isPending && callLead.variables?.id === lead.id}
                          onClick={() => callLead.mutate(lead)}
                        >
                          Call
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={!canContact}
                          title={!canContact ? "Consent required or lead opted out" : "Send WhatsApp"}
                          leftIcon={<MessageCircle className="h-3.5 w-3.5" />}
                          onClick={() => {
                            setWaLead(lead);
                            setWaText(
                              `Hello ${lead.name}, following up from Hyderabad Properties regarding ${lead.configuration} in ${lead.preferredLocation}. Would you like to confirm a site visit?`
                            );
                          }}
                        >
                          WhatsApp
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          leftIcon={<StickyNote className="h-3.5 w-3.5" />}
                          onClick={() => {
                            setNoteLead(lead);
                            setNoteText("");
                          }}
                        >
                          Note
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          leftIcon={<CalendarCheck className="h-3.5 w-3.5" />}
                          onClick={() => setVisitLead(lead)}
                        >
                          Visit
                        </Button>
                        <select
                          aria-label={`Change stage for ${lead.name}`}
                          value={lead.stage}
                          onChange={(e) =>
                            updateLead.mutate({ leadId: lead.id, payload: { stage: e.target.value } })
                          }
                          className="h-9 rounded-[8px] border border-[#D0D1DB] bg-white px-2.5 text-[12px] font-semibold text-[#101014] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4169E1]"
                        >
                          {LEAD_STAGES.map((s) => (
                            <option key={s} value={s}>
                              {LEAD_STAGE_LABELS[s]}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </>
      )}

      {/* Add Note Dialog */}
      <Dialog
        open={Boolean(noteLead)}
        onClose={() => setNoteLead(null)}
        title={`Add note — ${noteLead?.name ?? ""}`}
      >
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!noteLead || !noteText.trim()) return;
            updateLead.mutate({ leadId: noteLead.id, payload: { note: noteText.trim() } });
          }}
        >
          <Textarea
            label="Activity note"
            required
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            placeholder="Record call outcome, budget feedback, or next action..."
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setNoteLead(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={updateLead.isPending}>
              Save note
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Send WhatsApp / SMS Dialog */}
      <Dialog
        open={Boolean(waLead)}
        onClose={() => setWaLead(null)}
        title={`Send ${waChannel === "SMS" ? "SMS" : "WhatsApp"} — ${waLead?.name ?? ""}`}
      >
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            sendWhatsApp.mutate();
          }}
        >
          <div className="flex gap-2">
            {(["WHATSAPP", "SMS"] as const).map((ch) => (
              <button
                key={ch}
                type="button"
                onClick={() => setWaChannel(ch)}
                className={`rounded-[8px] px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                  waChannel === ch
                    ? "bg-[var(--brand-primary)] text-white"
                    : "border border-[var(--border-default)] text-[var(--text-secondary)]"
                }`}
              >
                {ch === "SMS" ? "SMS (Twilio)" : "WhatsApp"}
              </button>
            ))}
          </div>
          <Textarea
            label="Message (consent & opt-out checked)"
            required
            value={waText}
            onChange={(e) => setWaText(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setWaLead(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={sendWhatsApp.isPending}>
              {waChannel === "SMS" ? "Send SMS" : "Send WhatsApp"}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Schedule Site Visit Dialog */}
      <Dialog
        open={Boolean(visitLead)}
        onClose={() => setVisitLead(null)}
        title={`Schedule site visit — ${visitLead?.name ?? ""}`}
      >
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            scheduleVisit.mutate();
          }}
        >
          <Input
            label="Visit date & time (IST)"
            type="datetime-local"
            required
            value={visitSlot}
            onChange={(e) => setVisitSlot(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setVisitLead(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={scheduleVisit.isPending}>
              Schedule visit
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
