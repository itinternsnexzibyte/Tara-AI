import React, { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { SettingKey, Settings } from "@tara/shared";
import { Button, Card, Input, Select } from "@tara/ui";
import { CheckField, Notice, PageHeader, QueryView, useAction, useApi } from "../../components/CrmKit.js";

export function SettingsPage() {
  const query = useApi<{ settings: Settings }>("/api/settings");
  const { run, pending, notice } = useAction();
  return (
    <div className="space-y-6">
      <PageHeader title="Settings" description="Follow-ups, reminders, scoring and data rules.">
        <Button
          variant="secondary"
          loading={pending}
          onClick={() => run({ method: "POST", path: "/api/automation/run", done: "Automation ran. Due follow-ups and reminders were handled." })}
        >
          Run automation now
        </Button>
      </PageHeader>
      <Notice value={notice} />
      <QueryView query={query}>
        {({ settings }) => (
          <div className="grid items-start gap-6 lg:grid-cols-2">
            <Welcome initial={settings.welcome} />
            <FollowUps initial={settings.followUps} />
            <Scoring initial={settings.scoring} />
            <Visits initial={settings.visits} />
            <Duplicates initial={settings.duplicates} />
            <Intake initial={settings.intake} />
            <Retention initial={settings.retention} />
          </div>
        )}
      </QueryView>
    </div>
  );
}

/** One card per setting: a local draft, saved as a whole. */
function SettingCard<K extends SettingKey>({ name, title, initial, invalid, children }: {
  name: K;
  title: string;
  initial: Settings[K];
  invalid?: (draft: Settings[K]) => string | undefined;
  children: (draft: Settings[K], set: (patch: Partial<Settings[K]>) => void) => React.ReactNode;
}) {
  const [draft, setDraft] = useState(initial);
  const { run, pending, notice } = useAction();
  const problem = invalid?.(draft);
  return (
    <Card>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          run({ method: "PUT", path: `/api/settings/${name}`, body: draft, done: "Saved." });
        }}
      >
        <h2 className="text-[18px] font-bold">{title}</h2>
        <Notice value={notice} />
        {children(draft, (patch) => setDraft({ ...draft, ...patch }))}
        {problem && <p className="text-[14px] font-medium text-danger">{problem}</p>}
        <Button type="submit" loading={pending} disabled={Boolean(problem)}>
          Save
        </Button>
      </form>
    </Card>
  );
}

function NumberField({ label, value, onChange, min, max }: { label: string; value: number; onChange: (n: number) => void; min: number; max: number }) {
  return <Input label={label} type="number" required min={min} max={max} value={Number.isNaN(value) ? "" : value} onChange={(e) => onChange(e.target.valueAsNumber)} />;
}

function Welcome({ initial }: { initial: Settings["welcome"] }) {
  return (
    <SettingCard name="welcome" title="Opening form on the website" initial={initial}>
      {(v, set) => (
        <>
          <CheckField text="Ask visitors for their details before they can use the website" checked={v.enabled} onChange={(enabled) => set({ enabled })} />
          <Input label="Headline" required maxLength={160} value={v.headline} onChange={(e) => set({ headline: e.target.value })} />
          <Input label="Line below it" maxLength={200} value={v.note} onChange={(e) => set({ note: e.target.value })} />
          <p className="text-[14px] text-muted">Everyone who fills it in becomes a lead and is promised a call within 5 minutes, or when calling hours next begin.</p>
        </>
      )}
    </SettingCard>
  );
}

function FollowUps({ initial }: { initial: Settings["followUps"] }) {
  return (
    <SettingCard name="followUps" title="Automatic follow-ups" initial={initial}>
      {(v, set) => (
        <>
          <CheckField text="Plan follow-ups for every new lead" checked={v.enabled} onChange={(enabled) => set({ enabled })} />
          <CheckField
            text="Let Tara send and call by herself. When off, each step becomes a task for the executive. Consent, opt-out and calling hours always apply."
            checked={v.autoSend}
            onChange={(autoSend) => set({ autoSend })}
          />
          <ul className="space-y-2">
            {v.steps.map((s, i) => {
              const change = (patch: Partial<typeof s>) => set({ steps: v.steps.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
              return (
                <li key={i} className="flex items-end gap-2">
                  <NumberField label="Day" min={1} max={90} value={s.day} onChange={(day) => change({ day })} />
                  <Select label="Channel" value={s.channel} onChange={(e) => change({ channel: e.target.value as typeof s.channel })}>
                    <option value="WHATSAPP">WhatsApp</option>
                    <option value="VOICE">AI call</option>
                    <option value="EMAIL">Email</option>
                  </Select>
                  <button type="button" aria-label={`Remove step ${i + 1}`} disabled={v.steps.length === 1} onClick={() => set({ steps: v.steps.filter((_, j) => j !== i) })} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-control text-danger disabled:opacity-40">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              );
            })}
          </ul>
          {v.steps.length < 10 && (
            <Button size="sm" variant="secondary" leftIcon={<Plus className="h-4 w-4" />} onClick={() => set({ steps: [...v.steps, { day: Math.min(90, (v.steps.at(-1)?.day ?? 0) + 3), channel: "WHATSAPP" }] })}>
              Add step
            </Button>
          )}
          <div className="grid gap-4 sm:grid-cols-3">
            <Input label="Send at" type="time" required value={v.sendTime} onChange={(e) => set({ sendTime: e.target.value })} />
            <NumberField label="Tries if it fails" min={1} max={5} value={v.maxAttempts} onChange={(maxAttempts) => set({ maxAttempts })} />
            <NumberField label="Minutes between tries" min={15} max={1440} value={v.retryMinutes} onChange={(retryMinutes) => set({ retryMinutes })} />
          </div>
        </>
      )}
    </SettingCard>
  );
}

const WEIGHTS = [
  ["budget", "Budget fit"],
  ["locationAndType", "Location and type fit"],
  ["timeline", "Purchase timeline"],
  ["visit", "Site visit interest"],
  ["engagement", "Replies and activity"],
] as const;

function Scoring({ initial }: { initial: Settings["scoring"] }) {
  return (
    <SettingCard
      name="scoring"
      title="Lead score weights"
      initial={initial}
      invalid={(v) => {
        const total = WEIGHTS.reduce((n, [k]) => n + (v[k] || 0), 0);
        return total === 100 ? undefined : `The weights add up to ${total}. They must add up to 100.`;
      }}
    >
      {(v, set) => (
        <div className="grid gap-4 sm:grid-cols-2">
          {WEIGHTS.map(([k, text]) => (
            <NumberField key={k} label={text} min={0} max={100} value={v[k]} onChange={(n) => set({ [k]: n })} />
          ))}
        </div>
      )}
    </SettingCard>
  );
}

function Visits({ initial }: { initial: Settings["visits"] }) {
  return (
    <SettingCard name="visits" title="Site visit reminders" initial={initial}>
      {(v, set) => (
        <>
          <NumberField label="Hours before the visit" min={1} max={72} value={v.reminderHours} onChange={(reminderHours) => set({ reminderHours })} />
          <CheckField text="Also remind the customer, with an approved visit reminder template" checked={v.sendCustomerReminders} onChange={(sendCustomerReminders) => set({ sendCustomerReminders })} />
        </>
      )}
    </SettingCard>
  );
}

function Duplicates({ initial }: { initial: Settings["duplicates"] }) {
  return (
    <SettingCard name="duplicates" title="Duplicate leads" initial={initial}>
      {(v, set) => (
        <>
          <p className="text-[14px] text-muted">The same phone for the same project is always joined into one lead.</p>
          <Select label="Same phone, another project" value={v.samePhone} onChange={(e) => set({ samePhone: e.target.value as typeof v.samePhone })}>
            <option value="REVIEW">Ask a person to review</option>
            <option value="MERGE">Join automatically</option>
            <option value="ALLOW">Keep both</option>
          </Select>
          <Select label="Same email" value={v.sameEmail} onChange={(e) => set({ sameEmail: e.target.value as typeof v.sameEmail })}>
            <option value="REVIEW">Ask a person to review</option>
            <option value="ALLOW">Keep both</option>
          </Select>
        </>
      )}
    </SettingCard>
  );
}

function Intake({ initial }: { initial: Settings["intake"] }) {
  return (
    <SettingCard name="intake" title="Incoming leads" initial={initial}>
      {(v, set) => (
        <>
          <CheckField
            text="Our ad and portal forms show contact-consent wording, so their leads count as consented. Turn this on only if it is true for every form."
            checked={v.platformFormsIncludeConsent}
            onChange={(platformFormsIncludeConsent) => set({ platformFormsIncludeConsent })}
          />
          <CheckField text="Let Tara answer WhatsApp messages automatically" checked={v.whatsappAutoReply} onChange={(whatsappAutoReply) => set({ whatsappAutoReply })} />
        </>
      )}
    </SettingCard>
  );
}

function Retention({ initial }: { initial: Settings["retention"] }) {
  return (
    <SettingCard name="retention" title="How long to keep lost leads" initial={initial}>
      {(v, set) => (
        <>
          <NumberField label="Months" min={1} max={120} value={v.lostLeadMonths} onChange={(lostLeadMonths) => set({ lostLeadMonths })} />
          <p className="text-[14px] text-muted">Nothing is erased by itself. The Customer Data page shows what is due.</p>
        </>
      )}
    </SettingCard>
  );
}
