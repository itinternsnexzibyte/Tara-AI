import React, { useState } from "react";
import { useParams } from "react-router-dom";
import { MapPin, Phone } from "lucide-react";
import { BUSINESS } from "@tara/shared";
import { Button, cn, Input } from "@tara/ui";
import { formValues, label, localInput, Notice, QueryView, useAction, useApi } from "../../components/CrmKit.js";
import { lineButton } from "../../components/Page.js";
import { SeoHead } from "../../components/SeoHead.js";

interface Pass {
  id: string;
  status: string;
  slotAt: string;
  project: { name: string; address: string; mapUrl: string | null };
  coordinator: { name: string } | null;
}
/** Says in plain words where the booking stands. */
const HEADLINE: Record<string, string> = {
  REQUESTED: "We have your visit request",
  RESCHEDULED: "Your visit has a new time",
  SCHEDULED: "Your visit is planned",
  CONFIRMED: "Your visit is confirmed",
  COMPLETED: "Thank you for visiting",
  CANCELLED: "This visit is cancelled",
};
const part = (iso: string, options: Intl.DateTimeFormatOptions) => new Date(iso).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", ...options });
const OPEN = ["REQUESTED", "SCHEDULED", "CONFIRMED", "RESCHEDULED"];

export function VisitPassPage() {
  const { visitId } = useParams();
  const query = useApi<Pass>(`/api/public/visit-pass/${visitId}`);
  return (
    <div className="mx-auto max-w-[720px] px-4 pt-10 sm:px-8 lg:pt-14">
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
    <article>
      <SeoHead title={`Visit to ${pass.project.name}`} />
      <div className="bg-night p-6 text-white sm:p-10">
        <p className="text-[16px] font-semibold text-gold">{HEADLINE[pass.status] ?? label(pass.status)}</p>
        <h1 className="mt-3 text-balance font-display text-[38px] font-medium leading-[42px] sm:text-[52px] sm:leading-[54px]">{pass.project.name}</h1>
        <p className="mt-8 border-t border-night-line pt-6 font-display text-[28px] font-medium leading-9 sm:text-[34px] sm:leading-10">
          <time dateTime={pass.slotAt}>
            {part(pass.slotAt, { weekday: "long", day: "numeric", month: "long" })}
            <span className="block text-gold">{part(pass.slotAt, { hour: "numeric", minute: "2-digit" })}</span>
          </time>
        </p>
        <p className="mt-1 text-[14px] text-beige/80">India time</p>
      </div>
      <div className="space-y-6 border border-t-0 border-line bg-white p-6 sm:p-10">
      <p className="flex items-start gap-3 text-[16px] leading-7">
        <MapPin className="mt-1 h-5 w-5 shrink-0 text-burgundy" aria-hidden="true" /> {pass.project.address || "We will agree the place with you."}
      </p>
      {pass.coordinator && (
        <p className="text-[16px]">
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
          <a href={maps} target="_blank" rel="noreferrer" className={cn(lineButton, "min-h-11 px-5")}>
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
        <p className="border-t border-line pt-6 text-[15px] text-muted">
          Running late or have a question?{" "}
          <a href={`tel:${BUSINESS.phoneE164}`} className="inline-flex min-h-11 items-center gap-2 whitespace-nowrap font-semibold text-burgundy">
            <Phone className="h-4 w-4" aria-hidden="true" /> {BUSINESS.phoneDisplay}
          </a>
        </p>
      </div>
    </article>
  );
}
