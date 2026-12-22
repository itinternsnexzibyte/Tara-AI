import React, { useState } from "react";
import { Badge, Button, Card, Dialog, Input, Select } from "@tara/ui";
import { dateTime, FormButtons, formValues, label, Notice, useAction } from "../../components/CrmKit.js";
import type { LeadDetail } from "./leadTypes.js";

const CHANNELS = [
  ["ALL", "All channels"],
  ["WHATSAPP", "WhatsApp"],
  ["SMS", "SMS"],
  ["VOICE", "Phone calls"],
  ["EMAIL", "Email"],
] as const;
const channelName = (c: string) => CHANNELS.find(([k]) => k === c)?.[1] ?? label(c);

export function ConsentCard({ lead, editable }: { lead: LeadDetail; editable: boolean }) {
  const { run, pending, notice, fields } = useAction();
  const [dialog, setDialog] = useState<"record" | "optIn" | null>(null);
  const patch = (body: object, done: string) => run({ method: "PATCH", path: `/api/leads/${lead.id}`, body, done, then: () => setDialog(null) });
  return (
    <Card className="space-y-3">
      <h2 className="text-[16px] font-bold text-[#0A302C]">Contact permission</h2>
      <Notice value={notice} />
      {lead.consents.length === 0 ? (
        <p className="text-[14px] text-[#52635F]">No consent recorded, so messages and AI calls are blocked.</p>
      ) : (
        <ul className="space-y-2 text-[13px]">
          {lead.consents.slice(0, 6).map((c) => (
            <li key={c.id} className="flex items-start justify-between gap-3">
              <span>
                <strong>{channelName(c.channel)}</strong>
                <br />
                <span className="text-[#52635F]">
                  {c.source}, {dateTime(c.createdAt)}
                </span>
              </span>
              <Badge tone={c.granted ? "teal" : "danger"}>{c.granted ? "Agreed" : "Refused"}</Badge>
            </li>
          ))}
        </ul>
      )}
      {editable && (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={() => setDialog("record")}>
            Record consent
          </Button>
          <Button size="sm" variant="secondary" loading={pending} onClick={() => patch({ dndRegistered: !lead.dndRegistered }, "Do-not-disturb updated.")}>
            {lead.dndRegistered ? "Remove from DND" : "Mark as DND"}
          </Button>
          {lead.optedOut ? (
            <Button size="sm" variant="secondary" onClick={() => setDialog("optIn")}>
              Customer opted back in
            </Button>
          ) : (
            <Button
              size="sm"
              variant="destructive"
              onClick={() => window.confirm(`Stop all contact with ${lead.name}?`) && patch({ optedOut: true }, "Opted out. All planned contact was stopped.")}
            >
              Opt out
            </Button>
          )}
        </div>
      )}
      <Dialog open={dialog === "record"} onClose={() => setDialog(null)} title="Record consent">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            const v = formValues(e);
            run({
              method: "POST",
              path: `/api/leads/${lead.id}/consents`,
              body: { ...v, granted: v.granted === "yes" },
              done: "Consent recorded.",
              then: () => setDialog(null),
            });
          }}
        >
          <Notice value={notice?.ok ? null : notice} />
          <Select label="Channel" name="channel">
            {CHANNELS.map(([k, text]) => (
              <option key={k} value={k}>
                {text}
              </option>
            ))}
          </Select>
          <Select label="Customer's answer" name="granted">
            <option value="yes">Agreed to be contacted</option>
            <option value="no">Refused</option>
          </Select>
          <Input label="How did they tell us?" name="source" required minLength={3} placeholder="Said yes on the phone on 5 January" error={fields.source} />
          <FormButtons onCancel={() => setDialog(null)} pending={pending} />
        </form>
      </Dialog>
      <Dialog open={dialog === "optIn"} onClose={() => setDialog(null)} title="Customer opted back in">
        <form className="space-y-4" onSubmit={(e) => patch({ optedOut: false, note: formValues(e).note }, "Contact is allowed again where consent is recorded.")}>
          <Notice value={notice?.ok ? null : notice} />
          <Input label="How did the customer ask to be contacted again?" name="note" required error={fields.note} />
          <FormButtons onCancel={() => setDialog(null)} pending={pending} />
        </form>
      </Dialog>
    </Card>
  );
}
