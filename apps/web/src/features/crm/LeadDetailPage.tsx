import React, { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, CalendarCheck, Clock, MessageCircle, Pencil, PhoneCall } from "lucide-react";
import { getLeadTemperature, LEAD_PRIORITIES, LEAD_STAGE_LABELS, LEAD_STAGES, LOST_REASON_LABELS, LOST_REASONS } from "@tara/shared";
import { Badge, Button, Card, Select, Textarea } from "@tara/ui";
import { dateTime, label, Notice, QueryView, useAction, useApi } from "../../components/CrmKit.js";
import { OwnerSelect } from "../../components/pickers.js";
import { useAuth } from "../../context/AuthContext.js";
import { ConsentCard } from "./ConsentCard.js";
import { CallDialog, EditLeadDialog, FollowUpDialog, LostDialog, SendMessageDialog, VisitDialog } from "./LeadDialogs.js";
import type { LeadDetail } from "./leadTypes.js";

export function LeadDetailPage() {
  const { id } = useParams();
  const query = useApi<{ lead: LeadDetail }>(`/api/leads/${id}`);
  return (
    <div className="space-y-6">
      <Link to="/crm/leads" className="inline-flex items-center gap-1.5 text-[14px] font-medium text-[#0F4C45] hover:underline">
        <ArrowLeft className="h-4 w-4" /> Back to leads
      </Link>
      <QueryView query={query}>{({ lead }) => <Lead lead={lead} />}</QueryView>
    </div>
  );
}

type DialogName = "edit" | "lost" | "call" | "message" | "visit" | "followUp";

function Lead({ lead }: { lead: LeadDetail }) {
  const { can } = useAuth();
  const navigate = useNavigate();
  const { run, pending, notice, setNotice } = useAction();
  const [dialog, setDialog] = useState<DialogName | null>(null);
  const [note, setNote] = useState("");
  const temp = getLeadTemperature(lead.score);
  const edit = can("leads.edit");
  const patch = (body: object, done: string, then?: () => void) => run({ method: "PATCH", path: `/api/leads/${lead.id}`, body, done, then });
  const close = (text?: string) => {
    setDialog(null);
    if (text) setNotice({ ok: true, text });
  };
  const details: Array<[string, React.ReactNode]> = [
    ["Project", lead.project?.name],
    ["Wants", [lead.configuration, lead.propertyType && label(lead.propertyType)].filter(Boolean).join(", ")],
    ["Location", lead.preferredLocation],
    ["Budget", lead.budgetText],
    ["Timeline", lead.timeline],
    ["Home loan", lead.financingNeed],
    ["Objections", lead.objections],
    ["Best time to contact", lead.preferredContactTime],
    ["Next action", lead.nextAction],
    ["Next follow-up", lead.nextFollowUpAt && dateTime(lead.nextFollowUpAt)],
    ["Campaign", lead.campaignRecord?.name ?? lead.utmCampaign],
  ];

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-[30px] leading-[38px] font-semibold text-[#0A302C]">{lead.name}</h1>
            <Badge tone={temp === "Hot" ? "hot" : temp === "Warm" ? "warm" : "cold"}>
              {temp} ({lead.score})
            </Badge>
            {lead.optedOut && <Badge tone="danger">Opted out</Badge>}
            {lead.dndRegistered && <Badge tone="danger">Do not disturb</Badge>}
            {lead.archivedAt && <Badge>Archived</Badge>}
          </div>
          <p className="mt-1 text-[14px] text-[#52635F]">
            {lead.phone}
            {lead.email ? ` • ${lead.email}` : ""} • {label(lead.source)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {can("calls.place") && (
            <Button leftIcon={<PhoneCall className="h-4 w-4" />} disabled={lead.optedOut || lead.dndRegistered} onClick={() => setDialog("call")}>
              AI call
            </Button>
          )}
          {can("conversations.reply") && (
            <Button variant="secondary" leftIcon={<MessageCircle className="h-4 w-4" />} disabled={lead.optedOut} onClick={() => setDialog("message")}>
              Message
            </Button>
          )}
          {can("visits.manage") && (
            <Button variant="secondary" leftIcon={<CalendarCheck className="h-4 w-4" />} onClick={() => setDialog("visit")}>
              Site visit
            </Button>
          )}
          {can("followups.manage") && (
            <Button variant="secondary" leftIcon={<Clock className="h-4 w-4" />} disabled={lead.optedOut} onClick={() => setDialog("followUp")}>
              Follow-up
            </Button>
          )}
        </div>
      </div>
      <Notice value={notice} />
      {lead.pendingDuplicates > 0 && can("leads.merge") && (
        <p className="rounded-[10px] border border-[#D0D1DB] bg-white px-4 py-3 text-[14px]">
          This customer may have another lead.{" "}
          <Link to="/crm/leads/duplicates" className="font-bold text-[#0F4C45] hover:underline">
            Review duplicates
          </Link>
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-5">
          <Card className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-[16px] font-bold text-[#0A302C]">Lead details</h2>
              {edit && (
                <Button size="sm" variant="secondary" leftIcon={<Pencil className="h-3.5 w-3.5" />} onClick={() => setDialog("edit")}>
                  Edit
                </Button>
              )}
            </div>
            <dl className="text-[14px]">
              {details.map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 border-b border-[#D5DDD9] py-2">
                  <dt className="shrink-0 text-[#52635F]">{k}</dt>
                  <dd className="text-right font-semibold">{v || "Not shared"}</dd>
                </div>
              ))}
              <div className="flex justify-between gap-4 pt-2">
                <dt className="shrink-0 text-[#52635F]">Score</dt>
                <dd className="text-right text-[13px] text-[#0F4C45]">
                  {lead.scoreReason || "Initial enquiry"}
                  {lead.scoreOverridden && edit && (
                    <button type="button" className="ml-2 font-bold underline" onClick={() => patch({ resetScoreOverride: true }, "Tara is scoring this lead again.")}>
                      Use Tara&apos;s score
                    </button>
                  )}
                </dd>
              </div>
            </dl>
            {lead.aiSummary && (
              <div className="rounded-[10px] bg-[#DDE8E2]/60 p-3.5 text-[14px] text-[#0A302C]">
                <p className="text-[13px] font-bold">Tara&apos;s summary</p>
                <p className="mt-1">{lead.aiSummary}</p>
              </div>
            )}
            <Select
              label="Pipeline stage"
              value={lead.stage}
              disabled={!edit || pending}
              onChange={(e) => (e.target.value === "LOST" ? setDialog("lost") : patch({ stage: e.target.value }, "Stage updated."))}
            >
              {LEAD_STAGES.map((s) => (
                <option key={s} value={s}>
                  {LEAD_STAGE_LABELS[s]}
                </option>
              ))}
            </Select>
            {lead.stage === "LOST" && (
              <Select label="Lost reason" value={lead.lostReason ?? "OTHER"} disabled={!edit} onChange={(e) => patch({ lostReason: e.target.value }, "Reason updated.")}>
                {LOST_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {LOST_REASON_LABELS[r]}
                  </option>
                ))}
              </Select>
            )}
            <Select label="Priority" value={lead.priority} disabled={!edit} onChange={(e) => patch({ priority: e.target.value }, "Priority updated.")}>
              {LEAD_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {label(p)}
                </option>
              ))}
            </Select>
            {can("leads.assign") && (
              <OwnerSelect label="Assigned owner" value={lead.ownerId ?? ""} onChange={(e) => patch({ ownerId: e.target.value || null }, "Owner updated.")} />
            )}
            {edit && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  patch({ archived: !lead.archivedAt }, lead.archivedAt ? "Lead restored." : "Lead archived.", () => !lead.archivedAt && navigate("/crm/leads"))
                }
              >
                {lead.archivedAt ? "Restore lead" : "Archive lead"}
              </Button>
            )}
          </Card>
          <ConsentCard lead={lead} editable={edit} />
        </div>

        <div className="space-y-5 lg:col-span-7">
          {edit && (
            <Card>
              <form
                className="space-y-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (note.trim()) patch({ note }, "Note saved.", () => setNote(""));
                }}
              >
                <Textarea label="Add a note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Call outcome, preference or negotiation details" />
                <Button type="submit" size="sm" loading={pending} disabled={!note.trim()}>
                  Save note
                </Button>
              </form>
            </Card>
          )}
          <Schedule lead={lead} />
          <Contact lead={lead} />
          <Card>
            <h2 className="mb-4 text-[16px] font-bold text-[#0A302C]">Timeline</h2>
            {lead.activities.length === 0 && <p className="text-[14px] text-[#52635F]">Nothing has happened yet.</p>}
            <ol className="space-y-4">
              {lead.activities.map((a) => (
                <li key={a.id} className="flex items-start justify-between gap-4 border-l-2 border-[#0F4C45] py-1 pl-4">
                  <div className="min-w-0">
                    <p className="text-[14px] font-bold text-[#0A302C]">{label(a.type)}</p>
                    <p className="break-words text-[13px] text-[#52635F]">{describe(a.payloadJson)}</p>
                    <p className="mt-0.5 text-[12px] text-[#52635F]">By {a.actor}</p>
                  </div>
                  <time className="shrink-0 text-[12px] text-[#52635F]">{dateTime(a.createdAt)}</time>
                </li>
              ))}
            </ol>
          </Card>
        </div>
      </div>

      {dialog === "edit" && <EditLeadDialog lead={lead} onClose={close} />}
      {dialog === "lost" && <LostDialog lead={lead} onClose={close} />}
      {dialog === "call" && <CallDialog lead={lead} onClose={close} />}
      {dialog === "message" && <SendMessageDialog lead={lead} onClose={close} />}
      {dialog === "visit" && <VisitDialog lead={lead} onClose={close} />}
      {dialog === "followUp" && <FollowUpDialog lead={lead} onClose={close} />}
    </>
  );
}

/** Turns stored activity details into a readable line. */
function describe(json: string): string {
  try {
    const p = JSON.parse(json) as Record<string, unknown>;
    if (p.from && p.to) return `${label(String(p.from))} → ${label(String(p.to))}`;
    if (p.text) return String(p.text);
    return Object.entries(p)
      .filter(([k, v]) => v !== null && v !== undefined && v !== "" && typeof v !== "object" && !/id$/i.test(k))
      .map(([k, v]) => `${label(k.replace(/([A-Z])/g, " $1"))}: ${/At$/.test(k) ? dateTime(String(v)) : /^[A-Z_]+$/.test(String(v)) ? label(String(v)) : String(v)}`)
      .join(" • ");
  } catch {
    return json;
  }
}

function Schedule({ lead }: { lead: LeadDetail }) {
  const followUps = lead.followUps.filter((f) => f.status === "PENDING");
  if (followUps.length === 0 && lead.siteVisits.length === 0) return null;
  return (
    <Card>
      <h2 className="mb-3 text-[16px] font-bold text-[#0A302C]">Visits and follow-ups</h2>
      <ul className="divide-y divide-[#D5DDD9] text-[14px]">
        {lead.siteVisits.map((v) => (
          <li key={v.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
            <span>
              Visit: {v.project.name}, {dateTime(v.slotAt)}
            </span>
            <Badge tone={v.status === "COMPLETED" ? "teal" : "warm"}>{label(v.status)}</Badge>
          </li>
        ))}
        {followUps.map((f) => (
          <li key={f.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
            <span>
              {f.title}, {dateTime(f.dueAt)}
            </span>
            <Badge>{f.automated ? "Automatic" : label(f.channel)}</Badge>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function Contact({ lead }: { lead: LeadDetail }) {
  if (lead.calls.length === 0 && lead.conversations.length === 0) return null;
  return (
    <Card>
      <h2 className="mb-3 text-[16px] font-bold text-[#0A302C]">Calls and conversations</h2>
      <ul className="divide-y divide-[#D5DDD9] text-[14px]">
        {lead.conversations.map((c) => (
          <li key={c.id} className="flex items-center justify-between gap-3 py-2.5">
            <div className="min-w-0">
              <p className="font-semibold">{label(c.channel)}</p>
              <p className="truncate text-[13px] text-[#52635F]">{c.messages.at(-1)?.content ?? "No messages"}</p>
            </div>
            <Link to={`/crm/conversations?id=${c.id}`} className="shrink-0 font-bold text-[#0F4C45] hover:underline">
              Open
            </Link>
          </li>
        ))}
        {lead.calls.map((c) => (
          <li key={c.id} className="py-2.5">
            <p className="font-semibold">
              Call, {dateTime(c.createdAt)} — {label(c.status)}
              {c.durationSec ? ` (${Math.ceil(c.durationSec / 60)} min)` : ""}
            </p>
            <p className="text-[13px] text-[#52635F]">{c.summary || c.outcome}</p>
          </li>
        ))}
      </ul>
    </Card>
  );
}
