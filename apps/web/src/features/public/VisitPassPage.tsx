import React, { useState } from "react";
import { useParams } from "react-router-dom";
import { CalendarCheck, MapPin } from "lucide-react";
import { Badge, Button, Card, Input } from "@tara/ui";
import { dateTime, formValues, label, localInput, Notice, QueryView, useAction, useApi } from "../../components/CrmKit.js";
import { SeoHead } from "../../components/SeoHead.js";

interface Pass {
  id: string;
  status: string;
  slotAt: string;
  project: { name: string; address: string; mapUrl: string | null };
  coordinator: { name: string } | null;
}
const OPEN = ["REQUESTED", "SCHEDULED", "CONFIRMED", "RESCHEDULED"];

export function VisitPassPage() {
  const { visitId } = useParams();
  const query = useApi<Pass>(`/api/public/visit-pass/${visitId}`);
  return (
    <div className="mx-auto max-w-[640px] px-4 py-10">
      <QueryView query={query}>{(pass) => <PassCard pass={pass} />}</QueryView>
    </div>
  );
}

function PassCard({ pass }: { pass: Pass }) {
  const [mode, setMode] = useState<"move" | "cancel" | null>(null);
  const { run, pending, notice, fields } = useAction();
  const respond = (body: object, done: string) => run({ method: "POST", path: `/api/public/visit-pass/${pass.id}/respond`, body, done, then: () => setMode(null) });
  const maps =
    pass.project.mapUrl && /^https?:/i.test(pass.project.mapUrl)
      ? pass.project.mapUrl
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${pass.project.name} ${pass.project.address}`)}`;
  const open = OPEN.includes(pass.status) && new Date(pass.slotAt) > new Date();
  return (
    <Card className="space-y-5">
      <SeoHead title={`Visit pass for ${pass.project.name}`} />
      <Badge tone={pass.status === "CONFIRMED" ? "teal" : "warm"}>{label(pass.status)}</Badge>
      <div>
        <h1 className="font-display text-[28px] font-semibold text-ink">{pass.project.name}</h1>
        <p className="mt-1 flex items-start gap-1.5 text-[14px] text-muted">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-burgundy" /> {pass.project.address || "We will agree the place with you."}
        </p>
      </div>
      <div className="flex items-center gap-3 rounded-card bg-ivory p-4">
        <CalendarCheck className="h-6 w-6 shrink-0 text-burgundy" />
        <div>
          <p className="text-[13px] text-muted">Your visit (India time)</p>
          <p className="text-[16px] font-bold">{dateTime(pass.slotAt)}</p>
        </div>
      </div>
      {pass.coordinator && (
        <p className="text-[14px]">
          You will meet <strong>{pass.coordinator.name}</strong>.
        </p>
      )}
      <Notice value={notice} />
      <div className="flex flex-wrap gap-3">
        {open && pass.status !== "CONFIRMED" && (
          <Button loading={pending} onClick={() => respond({ action: "CONFIRM" }, "Thank you. Your visit is confirmed.")}>
            I will be there
          </Button>
        )}
        {pass.project.address && (
          <a href={maps} target="_blank" rel="noreferrer" className="inline-flex h-11 items-center gap-2 rounded-control border border-line bg-white px-5 text-[14px] font-bold hover:bg-beige">
            <MapPin className="h-4 w-4" /> Directions
          </a>
        )}
        {open && (
          <>
            <Button variant="secondary" aria-expanded={mode === "move"} onClick={() => setMode(mode === "move" ? null : "move")}>
              Change time
            </Button>
            <Button variant="secondary" aria-expanded={mode === "cancel"} onClick={() => setMode(mode === "cancel" ? null : "cancel")}>
              Cancel visit
            </Button>
          </>
        )}
      </div>
      {mode && (
        <form
          className="space-y-3 border-t border-line pt-4"
          onSubmit={(e) => {
            const v = formValues(e);
            if (mode === "move") respond({ action: "RESCHEDULE", slotAt: new Date(v.slotAt!).toISOString(), note: v.note }, "New time requested. Our team will confirm it.");
            else respond({ action: "CANCEL", note: v.note }, "Your visit is cancelled.");
          }}
        >
          {mode === "move" && <Input label="New date and time" name="slotAt" type="datetime-local" required min={localInput(new Date())} error={fields.slotAt} />}
          <Input label={mode === "move" ? "Note (optional)" : "Reason (optional)"} name="note" maxLength={300} />
          <Button type="submit" variant={mode === "cancel" ? "destructive" : "primary"} loading={pending}>
            {mode === "move" ? "Request this time" : "Cancel my visit"}
          </Button>
        </form>
      )}
    </Card>
  );
}
