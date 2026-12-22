import React, { useState } from "react";
import { Volume2 } from "lucide-react";
import { Badge, Button, Card, Dialog, Input, Textarea } from "@tara/ui";
import { CheckField, dateTime, formValues, Notice, PageHeader, QueryView, useAction, useApi } from "../../components/CrmKit.js";

interface Config {
  agentName: string;
  tone: string;
  languages: string[];
  welcomeEn: string;
  welcomeTe: string;
  callingWindowStart: string;
  callingWindowEnd: string;
  hotThreshold: number;
  warmThreshold: number;
  autoHandoffOnHot: boolean;
  qualificationQuestions: string[];
  extraInstructions: string;
  escalationKeywords: string[];
  promptVersion: number;
}

export function VoiceAgentPage() {
  const query = useApi<{ config: Config }>("/api/ai-agent/config");
  return (
    <div className="space-y-6">
      <PageHeader title="Tara settings" description="How Tara talks, what she asks, when she calls and when she passes a customer to a person." />
      <QueryView query={query}>{({ config }) => <ConfigForm key={config.promptVersion} config={config} />}</QueryView>
      <div className="grid gap-6 lg:grid-cols-2">
        <Evaluations />
        <Versions />
      </div>
    </div>
  );
}

const lines = (v?: string) => (v ?? "").split("\n").map((s) => s.trim()).filter(Boolean);

function ConfigForm({ config: c }: { config: Config }) {
  const { run, pending, notice, setNotice, fields } = useAction();
  const [languages, setLanguages] = useState(c.languages);
  const [handoff, setHandoff] = useState(c.autoHandoffOnHot);
  function preview(e: React.MouseEvent<HTMLButtonElement>, lang: "en" | "te") {
    const form = e.currentTarget.form!;
    if (!("speechSynthesis" in window)) return setNotice({ ok: false, text: "This browser cannot play speech." });
    window.speechSynthesis.cancel();
    const speech = new SpeechSynthesisUtterance((form.elements.namedItem(lang === "te" ? "welcomeTe" : "welcomeEn") as HTMLTextAreaElement).value);
    speech.lang = `${lang}-IN`;
    window.speechSynthesis.speak(speech);
  }
  const toggle = (lang: string) => (on: boolean) => setLanguages(on ? [...languages, lang] : languages.filter((l) => l !== lang));
  return (
    <Card>
      <form
        className="space-y-5"
        onSubmit={(e) => {
          const v = formValues(e);
          run({
            method: "PATCH",
            path: "/api/ai-agent/config",
            body: {
              ...v,
              languages,
              autoHandoffOnHot: handoff,
              hotThreshold: Number(v.hotThreshold),
              warmThreshold: Number(v.warmThreshold),
              extraInstructions: v.extraInstructions ?? "",
              qualificationQuestions: lines(v.qualificationQuestions),
              escalationKeywords: (v.escalationKeywords ?? "").split(",").map((s) => s.trim()).filter(Boolean),
            },
            done: "Saved. Run the check below to see that Tara still answers correctly.",
          });
        }}
      >
        <Notice value={notice} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Name" name="agentName" required defaultValue={c.agentName} error={fields.agentName} />
          <Input label="Tone" name="tone" required defaultValue={c.tone} error={fields.tone} />
          <Input label="Calls allowed from" name="callingWindowStart" type="time" required defaultValue={c.callingWindowStart} />
          <Input label="Calls allowed until" name="callingWindowEnd" type="time" required defaultValue={c.callingWindowEnd} error={fields.callingWindowEnd} />
          <Input label="Hot from score" name="hotThreshold" type="number" min={50} max={100} required defaultValue={c.hotThreshold} />
          <Input label="Warm from score" name="warmThreshold" type="number" min={20} max={80} required defaultValue={c.warmThreshold} error={fields.warmThreshold} />
        </div>
        <fieldset className="flex flex-wrap gap-5">
          <legend className="mb-2 text-[14px] font-bold">Languages</legend>
          <CheckField text="English" checked={languages.includes("en")} onChange={toggle("en")} />
          <CheckField text="Telugu" checked={languages.includes("te")} onChange={toggle("te")} />
        </fieldset>
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-2">
            <Textarea label="Welcome in English" name="welcomeEn" required minLength={10} maxLength={500} defaultValue={c.welcomeEn} />
            <Button type="button" size="sm" variant="secondary" leftIcon={<Volume2 className="h-4 w-4" />} onClick={(e) => preview(e, "en")}>
              Listen in this browser
            </Button>
          </div>
          <div className="space-y-2">
            <Textarea label="Welcome in Telugu" name="welcomeTe" required minLength={10} maxLength={500} defaultValue={c.welcomeTe} />
            <Button type="button" size="sm" variant="secondary" leftIcon={<Volume2 className="h-4 w-4" />} onClick={(e) => preview(e, "te")}>
              Listen in this browser
            </Button>
          </div>
          <Textarea label="Extra questions Tara asks (one per line, up to 8)" name="qualificationQuestions" defaultValue={c.qualificationQuestions.join("\n")} error={fields.qualificationQuestions} />
          <Textarea label="Extra instructions" name="extraInstructions" maxLength={1500} defaultValue={c.extraInstructions} />
        </div>
        <Input
          label="Words that bring in a person (separated by commas)"
          name="escalationKeywords"
          defaultValue={c.escalationKeywords.join(", ")}
          placeholder="lawyer, refund, complaint"
        />
        <CheckField text="Alert an executive as soon as a lead becomes hot" checked={handoff} onChange={setHandoff} />
        <Button type="submit" loading={pending} disabled={languages.length === 0}>
          Save settings
        </Button>
      </form>
    </Card>
  );
}

interface Run {
  id: string;
  promptVersion: number;
  engine: string;
  total: number;
  passed: number;
  createdAt: string;
  results: Array<{ prompt: string; reply: string; passed: boolean; problem?: string }>;
}
function Evaluations() {
  const query = useApi<{ items: Run[] }>("/api/ai-agent/evaluations");
  const { run, pending, notice } = useAction();
  const [open, setOpen] = useState<Run | null>(null);
  return (
    <Card className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[18px] font-bold">Check Tara&apos;s answers</h2>
        <Button size="sm" loading={pending} onClick={() => run({ method: "POST", path: "/api/ai-agent/evaluations", done: (r: { run: Run }) => `${r.run.passed} of ${r.run.total} checks passed.` })}>
          Run check
        </Button>
      </div>
      <p className="text-[14px] text-[#52635F]">Asks test questions and looks for invented prices, unsafe promises, missed handoffs and ignored opt-outs.</p>
      <Notice value={notice} />
      <QueryView query={query}>
        {({ items }) =>
          items.length === 0 ? (
            <p className="text-[14px]">No checks yet.</p>
          ) : (
            <ul className="divide-y divide-[#D5DDD9]">
              {items.slice(0, 8).map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 py-2.5 text-[14px]">
                  <span>
                    <Badge tone={r.passed === r.total ? "teal" : "warm"}>
                      {r.passed} of {r.total}
                    </Badge>
                    <span className="ml-2 text-[13px] text-[#52635F]">
                      Version {r.promptVersion}, {r.engine}, {dateTime(r.createdAt)}
                    </span>
                  </span>
                  <Button size="sm" variant="secondary" onClick={() => setOpen(r)}>
                    View
                  </Button>
                </li>
              ))}
            </ul>
          )
        }
      </QueryView>
      <Dialog open={Boolean(open)} onClose={() => setOpen(null)} title="Check results" maxWidthClass="max-w-3xl">
        <ul className="space-y-3 text-[14px]">
          {open?.results.map((r) => (
            <li key={r.prompt} className="rounded-[10px] border border-[#D5DDD9] p-3">
              <p className="flex items-start justify-between gap-2 font-bold">
                {r.prompt} <Badge tone={r.passed ? "teal" : "danger"}>{r.passed ? "Passed" : "Failed"}</Badge>
              </p>
              <p className="mt-1 whitespace-pre-wrap text-[#52635F]">{r.reply}</p>
              {r.problem && <p className="mt-1 text-[#B23A32]">{r.problem}</p>}
            </li>
          ))}
        </ul>
      </Dialog>
    </Card>
  );
}

function Versions() {
  const query = useApi<{ items: Array<{ id: string; version: number; createdAt: string; actor: string | null }> }>("/api/ai-agent/versions");
  const { run, pending, notice } = useAction();
  return (
    <Card className="space-y-4">
      <h2 className="text-[18px] font-bold">Earlier versions</h2>
      <Notice value={notice} />
      <QueryView query={query}>
        {({ items }) =>
          items.length === 0 ? (
            <p className="text-[14px]">A version is kept each time you save.</p>
          ) : (
            <ul className="divide-y divide-[#D5DDD9]">
              {items.map((v, i) => (
                <li key={v.id} className="flex items-center justify-between gap-3 py-2.5 text-[14px]">
                  <span>
                    Version {v.version}
                    <span className="block text-[13px] text-[#52635F]">
                      {v.actor ?? "Original"}, {dateTime(v.createdAt)}
                    </span>
                  </span>
                  {i === 0 ? (
                    <Badge tone="teal">In use</Badge>
                  ) : (
                    <Button size="sm" variant="secondary" disabled={pending} onClick={() => run({ method: "POST", path: `/api/ai-agent/versions/${v.id}/restore`, done: `Version ${v.version} is in use again.` })}>
                      Use this
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )
        }
      </QueryView>
    </Card>
  );
}
