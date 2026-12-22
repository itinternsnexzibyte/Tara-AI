import React, { useState } from "react";
import { LEAD_PRIORITIES, LOST_REASON_LABELS, LOST_REASONS, PROPERTY_TYPES } from "@tara/shared";
import { Dialog, Input, Select, Textarea } from "@tara/ui";
import { FormButtons, formValues, label, localInput, Notice, useAction, useApi } from "../../components/CrmKit.js";
import { OwnerSelect, ProjectSelect } from "../../components/pickers.js";
import { useAuth } from "../../context/AuthContext.js";
import type { LeadDetail } from "./leadTypes.js";

interface Props {
  lead: Pick<LeadDetail, "id" | "name" | "ownerId" | "projectId" | "email">;
  /** Called with a result message after success, or without one when cancelled. */
  onClose: (result?: string) => void;
}
const inDays = (days: number) => localInput(new Date(Date.now() + days * 86_400_000));

export function EditLeadDialog({ lead, onClose }: { lead: LeadDetail; onClose: Props["onClose"] }) {
  const { run, pending, notice, fields } = useAction();
  const { can } = useAuth();
  const campaigns = useApi<{ items: Array<{ id: string; name: string }> }>("/api/campaigns", can("campaigns.view")).data?.items;
  const text = (key: keyof LeadDetail, title: string, extra: object = {}) => (
    <Input label={title} name={key} defaultValue={String(lead[key] ?? "")} error={fields[key]} {...extra} />
  );
  return (
    <Dialog open onClose={() => onClose()} title={`Edit ${lead.name}`} maxWidthClass="max-w-2xl">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          const v = formValues(e);
          const score = Number(v.score);
          const optional = ["preferredLocation", "configuration", "budgetText", "timeline", "financingNeed", "objections", "preferredContactTime", "nextAction"];
          run({
            method: "PATCH",
            path: `/api/leads/${lead.id}`,
            body: {
              ...Object.fromEntries(optional.map((k) => [k, v[k] ?? ""])),
              name: v.name,
              email: v.email ?? "",
              propertyType: v.propertyType,
              projectId: v.projectId ?? null,
              ...(campaigns ? { campaignId: v.campaignId ?? null } : {}),
              ...(score !== lead.score ? { score, scoreReason: v.scoreReason } : {}),
            },
            then: () => onClose("Lead updated."),
          });
        }}
      >
        <Notice value={notice} />
        <div className="grid gap-4 sm:grid-cols-2">
          {text("name", "Name", { required: true })}
          {text("email", "Email", { type: "email" })}
          <ProjectSelect name="projectId" defaultValue={lead.projectId ?? ""} key={lead.projectId ?? "none"} />
          <Select label="Property type" name="propertyType" defaultValue={lead.propertyType ?? ""}>
            <option value="">Not known</option>
            {PROPERTY_TYPES.map((t) => (
              <option key={t} value={t}>
                {label(t)}
              </option>
            ))}
          </Select>
          {text("configuration", "Configuration")}
          {text("preferredLocation", "Preferred location")}
          {text("budgetText", "Budget")}
          {text("timeline", "Purchase timeline")}
          {text("financingNeed", "Home loan need")}
          {text("preferredContactTime", "Best time to contact")}
          {text("objections", "Objections")}
          {text("nextAction", "Next action")}
          {campaigns && (
            <Select label="Campaign" name="campaignId" defaultValue={lead.campaignId ?? ""}>
              <option value="">No campaign</option>
              {campaigns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          )}
          <Input label="Score (0–100)" name="score" type="number" min={0} max={100} defaultValue={lead.score} />
          <Input label="Reason, if you change the score" name="scoreReason" />
        </div>
        <FormButtons onCancel={() => onClose()} pending={pending} />
      </form>
    </Dialog>
  );
}

export function LostDialog({ lead, onClose }: Props) {
  const { run, pending, notice } = useAction();
  return (
    <Dialog open onClose={() => onClose()} title="Mark as lost" description="Planned follow-ups will stop.">
      <form
        className="space-y-4"
        onSubmit={(e) => run({ method: "PATCH", path: `/api/leads/${lead.id}`, body: { stage: "LOST", ...formValues(e) }, then: () => onClose("Lead marked as lost.") })}
      >
        <Notice value={notice} />
        <Select label="Why was this lead lost?" name="lostReason" required defaultValue="">
          <option value="" disabled>
            Choose a reason
          </option>
          {LOST_REASONS.map((r) => (
            <option key={r} value={r}>
              {LOST_REASON_LABELS[r]}
            </option>
          ))}
        </Select>
        <Textarea label="Note" name="note" />
        <FormButtons onCancel={() => onClose()} pending={pending} submit="Mark as lost" />
      </form>
    </Dialog>
  );
}

export function CallDialog({ lead, onClose }: Props) {
  const { run, pending, notice } = useAction();
  return (
    <Dialog open onClose={() => onClose()} title={`Call ${lead.name}`} description="Tara calls the customer and says that she is an AI assistant.">
      <form
        className="space-y-4"
        onSubmit={(e) =>
          run({
            method: "POST",
            path: "/api/calls",
            body: { leadId: lead.id, ...formValues(e) },
            then: (r: { call: { status: string; outcome: string } }) => onClose(`Call ${label(r.call.status).toLowerCase()}: ${r.call.outcome}`),
          })
        }
      >
        <Notice value={notice} />
        <Select label="Language" name="language">
          <option value="en">English</option>
          <option value="te">Telugu</option>
        </Select>
        <FormButtons onCancel={() => onClose()} pending={pending} submit="Start call" />
      </form>
    </Dialog>
  );
}

export interface Template {
  id: string;
  name: string;
  channel: string;
  language: string;
  body: string;
  status: string;
}

/** Template choice plus free text, shared by the lead page and the message screen. */
export function MessageFields({ channel, withoutChannel }: { channel?: string; withoutChannel?: boolean }) {
  const [current, setCurrent] = useState(channel ?? "WHATSAPP");
  const [templateId, setTemplateId] = useState("");
  const templates = useApi<{ items: Template[] }>("/api/message-templates?approved=true").data?.items.filter((t) => t.channel === current) ?? [];
  const chosen = templates.find((t) => t.id === templateId);
  return (
    <>
      {!withoutChannel && (
        <Select
          label="Channel"
          name="channel"
          value={current}
          onChange={(e) => {
            setCurrent(e.target.value);
            setTemplateId("");
          }}
        >
          <option value="WHATSAPP">WhatsApp</option>
          <option value="SMS">SMS</option>
          <option value="EMAIL">Email</option>
        </Select>
      )}
      <Select label="Approved template" name="templateId" value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
        <option value="">Write my own message</option>
        {templates.map((t) => (
          <option key={t.id} value={t.id}>
            {t.name} ({t.language === "te" ? "Telugu" : "English"})
          </option>
        ))}
      </Select>
      {chosen ? (
        <p className="whitespace-pre-wrap rounded-[8px] bg-[#F6F7F4] p-3 text-[14px]">{chosen.body}</p>
      ) : (
        <>
          <Textarea label="Message" name="message" required maxLength={2000} />
          {current === "WHATSAPP" && (
            <p className="text-[13px] text-[#52635F]">WhatsApp only delivers a typed message within 24 hours of the customer&apos;s last one. Use a template to start a conversation.</p>
          )}
        </>
      )}
    </>
  );
}

export const sendResult = (r: { provider: { status: string; error?: string } }) =>
  r.provider.status === "SENT"
    ? { ok: true, text: "Message sent." }
    : { ok: false, text: `Not sent: ${r.provider.error || (r.provider.status === "PROVIDER_NOT_CONFIGURED" ? "this channel is not connected yet" : label(r.provider.status))}. It was saved in the conversation.` };

export function SendMessageDialog({ lead, onClose }: Props) {
  const { run, pending, notice, setNotice } = useAction();
  return (
    <Dialog open onClose={() => onClose()} title={`Message ${lead.name}`}>
      <form
        className="space-y-4"
        onSubmit={(e) =>
          run({
            method: "POST",
            path: "/api/whatsapp/send",
            body: { leadId: lead.id, ...formValues(e) },
            then: (r: Parameters<typeof sendResult>[0]) => {
              const result = sendResult(r);
              if (result.ok) onClose(result.text);
              else setNotice(result);
            },
          })
        }
      >
        <Notice value={notice} />
        <MessageFields />
        <FormButtons onCancel={() => onClose()} pending={pending} submit="Send" />
      </form>
    </Dialog>
  );
}

export function VisitDialog({ lead, onClose }: Props) {
  const { run, pending, notice, fields } = useAction();
  const { can } = useAuth();
  return (
    <Dialog open onClose={() => onClose()} title={`Site visit for ${lead.name}`}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          const v = formValues(e);
          run({
            method: "POST",
            path: "/api/site-visits",
            body: { ...v, leadId: lead.id, slotAt: new Date(v.slotAt!).toISOString() },
            then: () => onClose("Site visit scheduled."),
          });
        }}
      >
        <Notice value={notice} />
        <ProjectSelect name="projectId" required blank="Choose a project" defaultValue={lead.projectId ?? ""} />
        <Input label="Date and time" name="slotAt" type="datetime-local" required defaultValue={inDays(2)} min={inDays(0)} error={fields.slotAt} />
        {can("leads.assign") && <OwnerSelect label="Executive" name="ownerId" blank="Lead's owner" />}
        <Textarea label="Notes" name="notes" maxLength={500} />
        <FormButtons onCancel={() => onClose()} pending={pending} submit="Schedule visit" />
      </form>
    </Dialog>
  );
}

export function FollowUpDialog({ lead, onClose }: Props) {
  const { run, pending, notice } = useAction();
  const { can } = useAuth();
  return (
    <Dialog open onClose={() => onClose()} title={`Follow up with ${lead.name}`}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          const v = formValues(e);
          run({
            method: "POST",
            path: "/api/follow-ups",
            body: { ...v, leadId: lead.id, dueAt: new Date(v.dueAt!).toISOString() },
            then: () => onClose("Follow-up added."),
          });
        }}
      >
        <Notice value={notice} />
        <Input label="What needs to be done?" name="title" required minLength={2} />
        <Input label="Due" name="dueAt" type="datetime-local" required defaultValue={inDays(1)} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Channel" name="channel" defaultValue="VOICE">
            <option value="VOICE">Phone call</option>
            <option value="WHATSAPP">WhatsApp</option>
            <option value="SMS">SMS</option>
            <option value="EMAIL">Email</option>
          </Select>
          <Select label="Priority" name="priority" defaultValue="NORMAL">
            {LEAD_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {label(p)}
              </option>
            ))}
          </Select>
        </div>
        {can("leads.assign") && <OwnerSelect name="ownerId" blank="Lead's owner" />}
        <Textarea label="Notes" name="notes" />
        <FormButtons onCancel={() => onClose()} pending={pending} submit="Add follow-up" />
      </form>
    </Dialog>
  );
}
