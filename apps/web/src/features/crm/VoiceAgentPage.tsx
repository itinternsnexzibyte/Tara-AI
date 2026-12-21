import React, { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Mic, PhoneCall, Save, Volume2 } from "lucide-react";
import { Badge, Button, Card, Input, Select, Skeleton, Textarea } from "@tara/ui";
import { apiFetch } from "../../lib/api.js";

interface AgentConfig {
  agentName: string;
  tone: string;
  languages: Array<"en" | "te">;
  welcomeEn: string;
  welcomeTe: string;
  callingWindowStart: string;
  callingWindowEnd: string;
  hotThreshold: number;
  warmThreshold: number;
  autoHandoffOnHot: boolean;
}

export function VoiceAgentPage() {
  const qc = useQueryClient();
  const [selectedLeadId, setSelectedLeadId] = useState("");
  const [callLang, setCallLang] = useState<"en" | "te">("en");
  const [notice, setNotice] = useState<string | null>(null);
  const [config, setConfig] = useState<AgentConfig | null>(null);

  const { data: cfgData, isLoading } = useQuery({
    queryKey: ["crm-ai-agent-config"],
    queryFn: () => apiFetch<{ config: AgentConfig }>("/api/ai-agent/config"),
  });

  useEffect(() => {
    if (cfgData?.config && !config) setConfig(cfgData.config);
  }, [cfgData, config]);

  const { data: leads } = useQuery({
    queryKey: ["crm-voice-leads"],
    queryFn: () =>
      apiFetch<{ items: Array<{ id: string; name: string; phone: string; optedOut: boolean }> }>(
        "/api/leads?limit=50"
      ),
  });

  const { data: integrations } = useQuery({
    queryKey: ["crm-integrations"],
    queryFn: () =>
      apiFetch<{ items: Array<{ id: string; configured: boolean; status: string }> }>(
        "/api/integrations"
      ),
  });

  const voiceIntegration = integrations?.items.find((i) => i.id === "voice");

  const saveConfigMutation = useMutation({
    mutationFn: () =>
      apiFetch("/api/ai-agent/config", {
        method: "PATCH",
        body: JSON.stringify(config),
      }),
    onSuccess: () => {
      setNotice("Tara AI Voice Agent configuration saved and audited.");
      qc.invalidateQueries({ queryKey: ["crm-ai-agent-config"] });
    },
    onError: (err) => setNotice(err instanceof Error ? err.message : "Could not save configuration"),
  });

  const queueCallMutation = useMutation({
    mutationFn: () =>
      apiFetch<{ call: { status: string; outcome: string } }>("/api/calls", {
        method: "POST",
        body: JSON.stringify({
          leadId: selectedLeadId || leads?.items.find((l) => !l.optedOut)?.id,
          language: callLang,
        }),
      }),
    onSuccess: (res) => {
      setNotice(`Outbound call job logged (${res.call.status}): ${res.call.outcome}`);
      qc.invalidateQueries({ queryKey: ["crm-calls"] });
    },
    onError: (err) => setNotice(err instanceof Error ? err.message : "Could not queue call"),
  });

  function playBrowserVoicePreview(lang: "en" | "te") {
    if (!config || typeof window === "undefined" || !("speechSynthesis" in window)) {
      setNotice("Browser speech synthesis is unavailable in this browser.");
      return;
    }
    window.speechSynthesis.cancel();
    const text = lang === "te" ? config.welcomeTe : config.welcomeEn;
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang === "te" ? "te-IN" : "en-IN";
    utter.rate = 0.96;
    window.speechSynthesis.speak(utter);
    setNotice(
      `Playing local browser audio preview (${lang === "te" ? "Telugu" : "English"}). Live PSTN calls require VOICE_API_KEY.`
    );
  }

  if (isLoading || !config) return <Skeleton className="h-80" />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-[30px] leading-[38px] font-semibold text-[#0A302C]">
            Tara AI Voice Agent
          </h1>
          <p className="text-[14px] text-[#52635F]">
            Configure Telugu & English AI voice qualification, calling windows, scoring thresholds,
            and consent-checked outbound calls.
          </p>
        </div>
        <Badge tone={voiceIntegration?.configured ? "teal" : "warm"}>
          Telephony: {voiceIntegration?.status ?? "CHECKING"}
        </Badge>
      </div>

      {notice && (
        <div className="rounded-[10px] border border-[#C8DBD0] bg-[#DDE8E2]/60 px-4 py-3 text-[14px] text-[#0A302C]">
          {notice}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Outbound Call Queue + Local Audio Preview */}
        <div className="lg:col-span-5 space-y-5">
          <Card className="space-y-4">
            <div className="flex items-center gap-2">
              <PhoneCall className="h-5 w-5 text-[#0F4C45]" />
              <h2 className="text-[18px] font-bold text-[#0A302C]">Queue Outbound AI Call</h2>
            </div>

            <Select
              label="Eligible lead (consent & DND checked)"
              value={selectedLeadId || leads?.items.find((l) => !l.optedOut)?.id || ""}
              onChange={(e) => setSelectedLeadId(e.target.value)}
            >
              {leads?.items.map((l) => (
                <option key={l.id} value={l.id} disabled={l.optedOut}>
                  {l.name} ({l.phone}) {l.optedOut ? "— OPTED OUT" : ""}
                </option>
              ))}
            </Select>

            <Select
              label="Conversation language"
              value={callLang}
              onChange={(e) => setCallLang(e.target.value as "en" | "te")}
            >
              <option value="en">English (en-IN)</option>
              <option value="te">Telugu (తెలుగు • te-IN)</option>
            </Select>

            <Button
              className="w-full"
              loading={queueCallMutation.isPending}
              leftIcon={<PhoneCall className="h-4 w-4" />}
              onClick={() => queueCallMutation.mutate()}
            >
              Queue AI Voice Call
            </Button>
          </Card>

          <Card className="space-y-3">
            <div className="flex items-center gap-2">
              <Mic className="h-5 w-5 text-[#B8863B]" />
              <h2 className="text-[16px] font-bold text-[#0A302C]">
                Local Voice Script Preview
              </h2>
            </div>
            <p className="text-[13px] text-[#52635F]">
              Audition Tara&apos;s opening AI disclosure script in your browser (not a live PSTN
              call).
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="secondary"
                leftIcon={<Volume2 className="h-4 w-4" />}
                onClick={() => playBrowserVoicePreview("en")}
              >
                Play English Greeting
              </Button>
              <Button
                size="sm"
                variant="secondary"
                leftIcon={<Volume2 className="h-4 w-4" />}
                onClick={() => playBrowserVoicePreview("te")}
              >
                Play తెలుగు Greeting
              </Button>
            </div>
          </Card>
        </div>

        {/* Agent Configuration */}
        <Card className="lg:col-span-7 space-y-4">
          <h2 className="text-[18px] font-bold text-[#0A302C]">Agent Configuration & Guardrails</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Agent name"
              value={config.agentName}
              onChange={(e) => setConfig({ ...config, agentName: e.target.value })}
            />
            <Input
              label="Communication tone"
              value={config.tone}
              onChange={(e) => setConfig({ ...config, tone: e.target.value })}
            />
          </div>

          <Textarea
            label="English opening script (must include AI disclosure)"
            value={config.welcomeEn}
            onChange={(e) => setConfig({ ...config, welcomeEn: e.target.value })}
          />

          <Textarea
            label="Telugu opening script (తెలుగు)"
            className="font-telugu"
            value={config.welcomeTe}
            onChange={(e) => setConfig({ ...config, welcomeTe: e.target.value })}
          />

          <div className="grid gap-4 sm:grid-cols-4">
            <Input
              label="Calling start"
              type="time"
              value={config.callingWindowStart}
              onChange={(e) => setConfig({ ...config, callingWindowStart: e.target.value })}
            />
            <Input
              label="Calling end"
              type="time"
              value={config.callingWindowEnd}
              onChange={(e) => setConfig({ ...config, callingWindowEnd: e.target.value })}
            />
            <Input
              label="Hot score ≥"
              type="number"
              value={config.hotThreshold}
              onChange={(e) => setConfig({ ...config, hotThreshold: Number(e.target.value) })}
            />
            <Input
              label="Warm score ≥"
              type="number"
              value={config.warmThreshold}
              onChange={(e) => setConfig({ ...config, warmThreshold: Number(e.target.value) })}
            />
          </div>

          <label className="flex items-center gap-2.5 text-[14px] text-[#17211F] cursor-pointer">
            <input
              type="checkbox"
              checked={config.autoHandoffOnHot}
              onChange={(e) => setConfig({ ...config, autoHandoffOnHot: e.target.checked })}
              className="h-4 w-4 accent-[#0F4C45]"
            />
            Auto-escalate to human sales executive when score reaches Hot threshold
          </label>

          <div className="flex justify-end pt-2">
            <Button
              leftIcon={<Save className="h-4 w-4" />}
              loading={saveConfigMutation.isPending}
              onClick={() => saveConfigMutation.mutate()}
            >
              Save agent settings
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
