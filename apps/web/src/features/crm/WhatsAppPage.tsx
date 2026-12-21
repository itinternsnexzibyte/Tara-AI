import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MessageCircle, Send, ShieldCheck } from "lucide-react";
import { Badge, Button, Card, EmptyState, Select, Skeleton, Textarea } from "@tara/ui";
import { apiFetch } from "../../lib/api.js";

const WHATSAPP_TEMPLATES = [
  {
    id: "enquiry_ack_en",
    label: "Enquiry Acknowledgement (English)",
    body: "Hello! Thank you for contacting Tara Homes. I am Tara, our AI assistant. We have received your enquiry and will share approved project brochures and live pricing shortly. Reply STOP anytime to opt out.",
  },
  {
    id: "enquiry_ack_te",
    label: "Enquiry Acknowledgement (తెలుగు)",
    body: "నమస్కారం! Tara Homes ను సంప్రదించినందుకు ధన్యవాదాలు. నేను తార (AI అసిస్టెంట్). మీ ప్రాపర్టీ వివరాల కోసం HMDA/RERA అనుమతి పొందిన బ్రోషర్ త్వరలో పంపుతాము.",
  },
  {
    id: "brochure_share",
    label: "Project Brochure & Location Pin",
    body: "Here are the verified details for Lakeview Residency, Narapally (HMDA & TS RERA P02200009101). 2 & 3 BHK apartments starting from ₹68 lakh. Would you like to book a guided site visit this Saturday or Sunday?",
  },
  {
    id: "visit_confirm",
    label: "Site Visit Confirmation",
    body: "Your guided site visit with Tara Homes is confirmed! Our field sales executive will meet you at the Experience Centre. Reply here if you need directions or wish to reschedule.",
  },
];

export function WhatsAppPage() {
  const qc = useQueryClient();
  const [selectedLeadId, setSelectedLeadId] = useState("");
  const [channel, setChannel] = useState<"WHATSAPP" | "SMS">("WHATSAPP");
  const [templateId, setTemplateId] = useState(WHATSAPP_TEMPLATES[0]!.id);
  const [message, setMessage] = useState(WHATSAPP_TEMPLATES[0]!.body);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const { data: leads, isLoading } = useQuery({
    queryKey: ["crm-wa-leads"],
    queryFn: () =>
      apiFetch<{
        items: Array<{ id: string; name: string; phone: string; optedOut: boolean }>;
      }>("/api/leads?limit=50"),
  });

  const { data: conversations } = useQuery({
    queryKey: ["crm-wa-conversations"],
    queryFn: () =>
      apiFetch<{
        items: Array<{
          id: string;
          channel: string;
          updatedAt: string;
          lead: { id: string; name: string; phone: string } | null;
          messages: Array<{ id: string; sender: string; content: string; createdAt: string }>;
        }>;
      }>("/api/conversations"),
  });

  const { data: integrations } = useQuery({
    queryKey: ["crm-integrations"],
    queryFn: () =>
      apiFetch<{ items: Array<{ id: string; configured: boolean; status: string }> }>(
        "/api/integrations"
      ),
  });

  const waIntegration = integrations?.items.find((i) => i.id === "whatsapp");

  const sendMutation = useMutation({
    mutationFn: () =>
      apiFetch<{ provider: { status: string; error?: string } }>("/api/whatsapp/send", {
        method: "POST",
        body: JSON.stringify({
          leadId: selectedLeadId || leads?.items.find((l) => !l.optedOut)?.id,
          message,
          templateName: templateId,
          channel,
        }),
      }),
    onSuccess: (res) => {
      const label = channel === "SMS" ? "SMS" : "WhatsApp message";
      setStatusNotice(
        res.provider.status === "SENT"
          ? `${label} sent via Twilio and logged to timeline.`
          : `${label} logged (${res.provider.status}): ${res.provider.error || "Configure Twilio or Meta credentials in .env for live dispatch."}`
      );
      qc.invalidateQueries({ queryKey: ["crm-wa-conversations"] });
    },
    onError: (err) => setStatusNotice(err instanceof Error ? err.message : "Failed to send message"),
  });

  if (isLoading) return <Skeleton className="h-72" />;

  const waConversations = (conversations?.items ?? []).filter(
    (c) => c.channel === "WHATSAPP" || c.channel === "SMS"
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-[30px] leading-[38px] font-semibold text-[#0A302C]">
            WhatsApp Business Integration
          </h1>
          <p className="text-[14px] text-[#52635F]">
            Official WhatsApp Business Cloud API templates, brochures, site-visit confirmations, and
            opt-out enforcement.
          </p>
        </div>
        <Badge tone={waIntegration?.configured ? "teal" : "warm"}>
          Cloud API: {waIntegration?.status ?? "CHECKING"}
        </Badge>
      </div>

      {statusNotice && (
        <div className="rounded-[10px] border border-[#C8DBD0] bg-[#DDE8E2]/60 px-4 py-3 text-[14px] text-[#0A302C]">
          {statusNotice}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Composer */}
        <Card className="lg:col-span-6 space-y-4">
          <div className="flex items-center gap-2">
            <MessageCircle className="h-5 w-5 text-[#0F4C45]" />
            <h2 className="text-[18px] font-bold text-[#0A302C]">Send approved template</h2>
          </div>

          <Select
            label="Delivery channel"
            value={channel}
            onChange={(e) => setChannel(e.target.value as "WHATSAPP" | "SMS")}
          >
            <option value="WHATSAPP">WhatsApp (Twilio / Meta Cloud API)</option>
            <option value="SMS">SMS (Twilio Programmable SMS)</option>
          </Select>

          <Select
            label="Recipient lead (consent-checked)"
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
            label="Approved template"
            value={templateId}
            onChange={(e) => {
              setTemplateId(e.target.value);
              const found = WHATSAPP_TEMPLATES.find((t) => t.id === e.target.value);
              if (found) setMessage(found.body);
            }}
          >
            {WHATSAPP_TEMPLATES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </Select>

          <Textarea
            label="Message body"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />

          <div className="flex items-center justify-between gap-3">
            <p className="flex items-center gap-1.5 text-[12px] text-[#52635F]">
              <ShieldCheck className="h-4 w-4 text-[#0F4C45]" /> Opt-out & consent verified on API
            </p>
            <Button
              loading={sendMutation.isPending}
              rightIcon={<Send className="h-4 w-4" />}
              onClick={() => sendMutation.mutate()}
            >
              {channel === "SMS" ? "Send SMS" : "Send WhatsApp"}
            </Button>
          </div>
        </Card>

        {/* Conversation History */}
        <Card className="lg:col-span-6 space-y-4">
          <h2 className="text-[18px] font-bold text-[#0A302C]">WhatsApp & SMS History</h2>
          <p className="text-[12px] font-mono text-[#52635F]">
            Webhook intake: POST /api/webhooks/whatsapp (JSON & Twilio form-encoded)
          </p>

          {waConversations.length === 0 ? (
            <EmptyState
              title="No WhatsApp or SMS conversations logged yet"
              description="Send a WhatsApp template or SMS on the left, or connect your Twilio webhook to record live threads."
            />
          ) : (
            <div className="space-y-3 max-h-[380px] overflow-y-auto">
              {waConversations.map((conv) => (
                <div key={conv.id} className="rounded-[10px] border border-[#D5DDD9] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <p className="text-[14px] font-bold text-[#0A302C]">
                        {conv.lead?.name || "Customer"}
                      </p>
                      <Badge tone={conv.channel === "SMS" ? "neutral" : "teal"}>
                        {conv.channel}
                      </Badge>
                    </div>
                    <span className="text-[12px] text-[#52635F]">{conv.lead?.phone}</span>
                  </div>
                  <div className="mt-2 space-y-1.5">
                    {conv.messages.map((m) => (
                      <p key={m.id} className="rounded-[8px] bg-[#DDE8E2]/60 px-3 py-2 text-[13px] text-[#17211F]">
                        {m.content}
                      </p>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
