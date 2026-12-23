import crypto from "node:crypto";
import { verifyHmacSignature, verifySharedSecret, verifyTwilioSignature } from "@tara/adapters";
import { Prisma, prisma, type Lead } from "@tara/db";
import { advanceStage, LEAD_SOURCES, normalizePhoneE164, type LeadSource } from "@tara/shared";
import { env, logger } from "../../config.js";
import { getWhatsApp } from "../../lib/providers.js";
import { AppError } from "../../middleware/error.js";
import { onCustomerReply } from "../automation/sequence.js";
import { extractCustomerSignals, handleTaraChatMessage } from "../chat/service.js";
import { captureLead, optOutLead } from "../leads/capture.js";
import { rescoreLead } from "../leads/service.js";
import { notifyOwner } from "../messaging/notify.js";
import { getOrCreateConversation } from "../messaging/service.js";
import { getSetting } from "../settings/service.js";

export const WEBHOOK_PROVIDERS = ["whatsapp", "meta", "google", "portal", "voice"] as const;
export type WebhookProvider = (typeof WEBHOOK_PROVIDERS)[number];
type Json = Record<string, unknown>;

const str = (v: unknown): string => (typeof v === "string" ? v.trim() : typeof v === "number" ? String(v) : "");
const obj = (v: unknown): Json => (v && typeof v === "object" && !Array.isArray(v) ? (v as Json) : {});
const arr = (v: unknown): Json[] => (Array.isArray(v) ? (v as Json[]) : []);

export interface WebhookRequest {
  provider: WebhookProvider;
  rawBody: string;
  headers: Record<string, string | string[] | undefined>;
  url: string;
  payload: Json;
}

/** Each provider proves itself differently. Production refuses events from a provider with no secret set. */
function verify({ provider, rawBody, headers, url, payload }: WebhookRequest): void {
  const h = (k: string) => (Array.isArray(headers[k]) ? headers[k][0] : headers[k]) as string | undefined;
  const hub = h("x-hub-signature-256") ?? h("x-tara-signature");
  let secret = "";
  let ok = false;
  switch (provider) {
    case "whatsapp":
      if (h("x-twilio-signature") || str(payload.MessageSid)) {
        secret = env.TWILIO_AUTH_TOKEN;
        ok = verifyTwilioSignature(url, payload, h("x-twilio-signature"), secret);
      } else {
        secret = env.WHATSAPP_APP_SECRET;
        ok = verifyHmacSignature(rawBody, hub, secret);
      }
      break;
    case "meta":
      secret = env.META_APP_SECRET;
      ok = verifyHmacSignature(rawBody, hub, secret);
      break;
    case "portal":
      secret = env.PORTAL_WEBHOOK_SECRET;
      ok = verifyHmacSignature(rawBody, hub, secret);
      break;
    case "google":
      secret = env.GOOGLE_LEAD_WEBHOOK_KEY || env.GOOGLE_LEAD_FORM_KEY;
      ok = verifySharedSecret(str(payload.google_key), secret);
      break;
    case "voice":
      secret = env.VOICE_WEBHOOK_SECRET;
      ok =
        verifySharedSecret(h("x-vapi-secret") ?? h("authorization")?.replace(/^Bearer /i, ""), secret) ||
        verifyHmacSignature(rawBody, hub, secret);
      break;
  }
  if (!secret) {
    if (env.NODE_ENV !== "production") return;
    throw new AppError(503, "WEBHOOK_NOT_CONFIGURED", `The ${provider} webhook has no secret configured on this server.`);
  }
  if (!ok) throw new AppError(401, "INVALID_SIGNATURE", "Webhook signature verification failed.");
}

function eventIdOf(provider: WebhookProvider, payload: Json, rawBody: string): string {
  const sid = str(payload.MessageSid) || str(payload.SmsSid);
  if (sid) return `twilio:${sid}:${str(payload.Body) ? "inbound" : str(payload.MessageStatus) || "event"}`;
  if (provider === "google" && str(payload.lead_id)) return `google:${str(payload.lead_id)}`;
  const id = str(payload.id) || str(payload.eventId);
  if (id) return id;
  return `${provider}:${crypto.createHash("sha256").update(rawBody).digest("hex")}`;
}

/** Verifies, de-duplicates, stores and then processes one provider event. */
export async function receiveWebhook(input: WebhookRequest) {
  verify(input);
  const eventId = eventIdOf(input.provider, input.payload, input.rawBody);
  const { google_key: _secret, ...stored } = input.payload;
  let event;
  try {
    event = await prisma.webhookEvent.create({
      data: { provider: input.provider, providerEventId: eventId, payloadJson: JSON.stringify(stored), status: "RECEIVED" },
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") return { duplicate: true, eventId };
    throw err;
  }
  const status = await processEvent(event.id);
  return { duplicate: false, eventId, status };
}

/** Runs a stored event. Failures are kept with their reason, so an administrator can replay them. */
export async function processEvent(id: string): Promise<"PROCESSED" | "IGNORED" | "FAILED"> {
  const event = await prisma.webhookEvent.findUnique({ where: { id } });
  if (!event) throw new AppError(404, "NOT_FOUND", "Webhook event not found.");
  try {
    const handled = await dispatch(event.provider as WebhookProvider, JSON.parse(event.payloadJson) as Json);
    const status = handled ? "PROCESSED" : "IGNORED";
    await prisma.webhookEvent.update({ where: { id }, data: { status, error: null, processedAt: new Date() } });
    return status;
  } catch (err) {
    const error = err instanceof Error ? err.message : "Unknown error";
    logger.error({ eventId: id, provider: event.provider, error }, "Webhook processing failed");
    await prisma.webhookEvent.update({ where: { id }, data: { status: "FAILED", error: error.slice(0, 900), processedAt: new Date() } });
    await notifyOwner(null, `A ${event.provider} event could not be processed`, error.slice(0, 200), "/crm/integrations");
    return "FAILED";
  }
}

async function dispatch(provider: WebhookProvider, p: Json): Promise<boolean> {
  switch (provider) {
    case "whatsapp":
      return str(p.MessageSid) || str(p.From) ? twilioMessage(p) : metaWhatsApp(p);
    case "meta":
      return metaLeadAds(p);
    case "google":
      return googleLead(p);
    case "portal":
      return portalLead(p);
    case "voice":
      return voiceEvent(p);
  }
}

/* ---------------- Messages ---------------- */

const STATUS_ORDER = ["RECORDED", "SENT", "DELIVERED", "READ"];

async function updateDelivery(providerId: string, raw: string, error?: string): Promise<boolean> {
  const status = ({ sent: "SENT", queued: "SENT", delivered: "DELIVERED", read: "READ", failed: "FAILED", undelivered: "FAILED" } as Record<string, string>)[raw.toLowerCase()];
  if (!status) return false;
  const message = await prisma.message.findFirst({ where: { providerId } });
  if (!message) return false;
  // Updates can arrive out of order; never move a message backwards
  if (status !== "FAILED" && STATUS_ORDER.indexOf(status) <= STATUS_ORDER.indexOf(message.status)) return true;
  await prisma.message.update({ where: { id: message.id }, data: { status, error: error || null } });
  return true;
}

async function twilioMessage(p: Json): Promise<boolean> {
  const from = str(p.From);
  const body = str(p.Body);
  if (from && body) {
    return inboundMessage({
      channel: /^whatsapp:/i.test(from) ? "WHATSAPP" : "SMS",
      phone: from.replace(/^whatsapp:/i, ""),
      text: body,
      providerId: str(p.MessageSid) || str(p.SmsSid),
      name: str(p.ProfileName),
    });
  }
  const status = str(p.MessageStatus) || str(p.SmsStatus);
  return status ? updateDelivery(str(p.MessageSid), status, str(p.ErrorCode) && `Twilio error ${str(p.ErrorCode)}`) : false;
}

async function metaWhatsApp(p: Json): Promise<boolean> {
  let handled = false;
  for (const change of arr(p.entry).flatMap((e) => arr(e.changes))) {
    const value = obj(change.value);
    const names = new Map(arr(value.contacts).map((c) => [str(c.wa_id), str(obj(c.profile).name)]));
    for (const m of arr(value.messages)) {
      const text = str(obj(m.text).body) || str(obj(m.button).text) || str(obj(obj(m.interactive).button_reply).title) || `[${str(m.type) || "unsupported"} message]`;
      await inboundMessage({ channel: "WHATSAPP", phone: `+${str(m.from)}`, text, providerId: str(m.id), name: names.get(str(m.from)) });
      handled = true;
    }
    for (const s of arr(value.statuses)) {
      await updateDelivery(str(s.id), str(s.status), str(arr(s.errors)[0]?.title));
      handled = true;
    }
  }
  return handled;
}

const STOP = /^\s*(stop|unsubscribe|cancel|quit|stop all|opt\s*out)\s*[.!]*\s*$/i;

async function inboundMessage(input: { channel: "WHATSAPP" | "SMS"; phone: string; text: string; providerId: string; name?: string }): Promise<boolean> {
  if (input.providerId && (await prisma.message.findFirst({ where: { providerId: input.providerId } }))) return true;
  let phone: string;
  try {
    phone = normalizePhoneE164(input.phone);
  } catch {
    phone = input.phone; // numbers outside India still match a stored lead
  }
  const known = await prisma.lead.findMany({ where: { phone, archivedAt: null }, orderBy: { updatedAt: "desc" } });
  const stop = STOP.test(input.text);
  if (stop) {
    for (const l of known) await optOutLead(l.id, "Customer", input.channel, input.text);
    if (known.length === 0) return false;
  }
  let lead: Lead | undefined = known[0];
  if (!lead) {
    if (input.channel === "SMS") return false;
    // Someone who writes to our WhatsApp number agrees to be answered there, and only there
    lead = (
      await captureLead({
        name: input.name || "WhatsApp contact",
        phone,
        source: "WHATSAPP",
        message: input.text.slice(0, 500),
        consentChannels: ["WHATSAPP"],
        consentSource: "Customer messaged us on WhatsApp",
        actor: "WhatsApp",
      })
    ).lead;
  }
  const conversation = await getOrCreateConversation(lead, input.channel);
  await prisma.lead.update({ where: { id: lead.id }, data: { lastContactAt: new Date() } });

  const autoReply =
    !stop &&
    input.channel === "WHATSAPP" &&
    !lead.optedOut &&
    !conversation.assignedToId &&
    (await getSetting("intake")).whatsappAutoReply &&
    getWhatsApp().isConfigured();

  if (autoReply) {
    const reply = await handleTaraChatMessage({ sessionId: conversation.id, content: input.text, channel: "WHATSAPP", providerId: input.providerId });
    if (reply.reply && reply.messageId) {
      const sent = await getWhatsApp().sendText(phone, reply.reply);
      await prisma.message.update({
        where: { id: reply.messageId },
        data: { status: sent.status, providerId: sent.providerMessageId ?? null, error: sent.error ?? null },
      });
    }
  } else {
    await prisma.message.create({
      data: { conversationId: conversation.id, sender: "CUSTOMER", content: input.text, providerId: input.providerId || null },
    });
    await prisma.conversation.update({ where: { id: conversation.id }, data: { updatedAt: new Date() } });
  }
  if (!stop) {
    await onCustomerReply(lead.id, input.channel);
    await rescoreLead(lead.id);
  }
  await notifyOwner(
    conversation.assignedToId ?? lead.ownerId,
    stop ? `${lead.name} opted out` : `${lead.name} replied on ${input.channel === "SMS" ? "SMS" : "WhatsApp"}`,
    input.text.slice(0, 140),
    `/crm/conversations?id=${conversation.id}`
  );
  return true;
}

/* ---------------- Lead forms ---------------- */

const FIELD_NAMES: Array<[string, RegExp]> = [
  ["phone", /phone|mobile|contact_?no/i],
  ["email", /email/i],
  ["name", /^(full_?name|name|user_?name)$/i],
  ["firstName", /first_?name/i],
  ["lastName", /last_?name/i],
  ["budgetText", /budget/i],
  ["configuration", /bhk|config|unit|property/i],
  ["timeline", /timeline|when|plan/i],
  ["preferredLocation", /location|area|city|locality/i],
  ["message", /message|comment|question/i],
];

async function saveFormLead(fields: Array<{ name: string; value: string }>, extra: { source: LeadSource; platformLeadId: string; campaignId?: string; projectId?: string; label: string; consentGiven?: boolean }) {
  const f: Record<string, string> = {};
  for (const { name, value } of fields) {
    const key = FIELD_NAMES.find(([, re]) => re.test(name))?.[0];
    if (key && value && !f[key]) f[key] = value;
  }
  if (!f.phone) throw new Error(`${extra.label}: the form has no phone number field, so no lead could be created.`);
  const consent = extra.consentGiven || (await getSetting("intake")).platformFormsIncludeConsent;
  await captureLead({
    name: f.name || [f.firstName, f.lastName].filter(Boolean).join(" ") || `${extra.label} enquiry`,
    phone: f.phone,
    email: f.email && /^\S+@\S+\.\S+$/.test(f.email) ? f.email : null,
    budgetText: f.budgetText?.replace(/_/g, " "),
    configuration: f.configuration?.replace(/_/g, " ").slice(0, 60),
    timeline: f.timeline?.replace(/_/g, " ").slice(0, 80),
    preferredLocation: f.preferredLocation?.replace(/_/g, " ").slice(0, 120),
    message: f.message?.slice(0, 1000),
    source: extra.source,
    platformLeadId: extra.platformLeadId,
    campaign: extra.campaignId,
    projectId: extra.projectId,
    consentChannels: consent ? ["ALL"] : [],
    consentSource: `${extra.label} form`,
    actor: extra.label,
  });
}

async function metaLeadAds(p: Json): Promise<boolean> {
  const ids = arr(p.entry)
    .flatMap((e) => arr(e.changes))
    .filter((c) => c.field === "leadgen")
    .map((c) => str(obj(c.value).leadgen_id))
    .filter(Boolean);
  for (const id of ids) {
    if (await prisma.lead.findFirst({ where: { platformLeadId: id } })) continue;
    if (!env.META_PAGE_ACCESS_TOKEN) throw new Error("META_PAGE_ACCESS_TOKEN is not set, so the lead's details could not be fetched from Meta.");
    const res = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(id)}?fields=field_data,campaign_id,platform`, {
      headers: { Authorization: `Bearer ${env.META_PAGE_ACCESS_TOKEN}` },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`Meta refused lead ${id} (${res.status}): ${(await res.text()).slice(0, 200)}`);
    const lead = (await res.json()) as Json;
    await saveFormLead(
      arr(lead.field_data).map((f) => ({ name: str(f.name), value: str((f.values as unknown[] | undefined)?.[0]) })),
      { source: "META_ADS", platformLeadId: id, campaignId: str(lead.campaign_id) || undefined, label: "Meta lead ad" }
    );
  }
  return ids.length > 0;
}

async function googleLead(p: Json): Promise<boolean> {
  if (p.is_test === true) return false;
  await saveFormLead(
    arr(p.user_column_data).map((c) => ({ name: str(c.column_id) || str(c.column_name), value: str(c.string_value) })),
    { source: "GOOGLE_ADS", platformLeadId: str(p.lead_id), campaignId: str(p.campaign_id) || undefined, label: "Google lead form" }
  );
  return true;
}

async function portalLead(p: Json): Promise<boolean> {
  const source = str(p.source).toUpperCase();
  const project = str(p.project);
  const found = project
    ? await prisma.project.findFirst({ where: { OR: [{ id: project }, { slug: project }, { name: project }] }, select: { id: true } })
    : null;
  await saveFormLead(
    Object.entries(p).map(([name, value]) => ({ name, value: str(value) })),
    {
      source: (LEAD_SOURCES as readonly string[]).includes(source) ? (source as LeadSource) : "PROPERTY_PORTAL",
      platformLeadId: str(p.id) || str(p.eventId),
      campaignId: str(p.campaign) || undefined,
      projectId: found?.id,
      label: str(p.portal) || "Property portal",
      consentGiven: p.consent === true,
    }
  );
  return true;
}

/* ---------------- Voice (Vapi) ---------------- */

const NOT_ANSWERED = /no-answer|did-not-answer|busy|voicemail|rejected|did-not-give-microphone/i;

async function voiceEvent(p: Json): Promise<boolean> {
  const m = obj(p.message);
  const type = str(m.type);
  if (type !== "status-update" && type !== "end-of-call-report") return false;
  const vapiCall = obj(m.call);
  const providerCallId = str(vapiCall.id);
  if (!providerCallId) return false;

  let call = await prisma.call.findFirst({ where: { providerCallId } });
  if (!call) {
    const number = str(obj(m.customer).number) || str(obj(vapiCall.customer).number);
    if (str(vapiCall.type) !== "inboundPhoneCall" || !number) return false;
    const { lead } = await captureLead({
      name: str(obj(m.customer).name) || "Phone caller",
      phone: number,
      source: "PHONE_CALL",
      consentChannels: [],
      consentSource: "",
      actor: "Tara voice",
    });
    call = await prisma.call.create({ data: { leadId: lead.id, providerCallId, direction: "INBOUND", status: "IN_PROGRESS" } });
  }
  if (type === "status-update") {
    if (["COMPLETED", "FAILED", "NO_ANSWER"].includes(call.status)) return true;
    const status = ({ queued: "QUEUED", ringing: "QUEUED", "in-progress": "IN_PROGRESS", forwarding: "IN_PROGRESS" } as Record<string, string>)[str(m.status)];
    if (status) await prisma.call.update({ where: { id: call.id }, data: { status } });
    return true;
  }

  const artifact = obj(m.artifact);
  const turns = arr(artifact.messages).filter((t) => ["bot", "user"].includes(str(t.role)) && str(t.message));
  const customerText = turns.filter((t) => t.role === "user").map((t) => str(t.message)).join(" ");
  const reason = str(m.endedReason);
  const durationSec = Math.max(0, Math.round((Date.parse(str(m.endedAt)) - Date.parse(str(m.startedAt))) / 1000)) || 0;
  const status = NOT_ANSWERED.test(reason) ? "NO_ANSWER" : /error|failed/i.test(reason) && !customerText ? "FAILED" : "COMPLETED";
  const signals = extractCustomerSignals(customerText, customerText);
  const structured = obj(artifact.structuredOutputs);
  const summary = str(obj(m.analysis).summary) || signals.aiSummary || null;

  await prisma.call.update({
    where: { id: call.id },
    data: {
      status,
      durationSec,
      endedAt: m.endedAt ? new Date(str(m.endedAt)) : new Date(),
      transcript: str(artifact.transcript) || null,
      summary,
      recordingUrl: str(artifact.recordingUrl) || str(obj(obj(artifact.recording).mono).combinedUrl) || null,
      outcome: reason || null,
      qualificationJson: JSON.stringify({
        budget: signals.budgetText,
        configuration: signals.configuration,
        location: signals.preferredLocation,
        timeline: signals.timeline,
        financing: signals.financingNeed,
        ...(Object.keys(structured).length > 0 ? { provider: structured } : {}),
        ...(typeof m.cost === "number" ? { costUsd: m.cost } : {}),
      }),
    },
  });
  const lead = await prisma.lead.findUniqueOrThrow({ where: { id: call.leadId } });
  if (turns.length > 0) {
    const conversation = await prisma.conversation.create({
      data: { leadId: lead.id, projectId: lead.projectId, channel: "VOICE", providerId: providerCallId, language: call.language, status: "CLOSED" },
    });
    await prisma.message.createMany({
      data: turns.map((t, i) => ({
        conversationId: conversation.id,
        sender: t.role === "user" ? "CUSTOMER" : "TARA",
        content: str(t.message),
        createdAt: new Date(Date.now() + i),
      })),
    });
  }
  if (status === "COMPLETED") {
    await prisma.lead.update({
      where: { id: lead.id },
      data: {
        budgetText: signals.budgetText ?? undefined,
        configuration: signals.configuration ?? undefined,
        preferredLocation: signals.preferredLocation ?? undefined,
        timeline: signals.timeline ?? undefined,
        financingNeed: signals.financingNeed ?? undefined,
        aiSummary: summary ?? undefined,
        lastContactAt: new Date(),
        stage: advanceStage(lead.stage, "AI_ENGAGED"),
      },
    });
    if (/\b(do not call|don'?t call( me)?( again)?|stop calling|remove (me|my number))\b/i.test(customerText)) {
      await optOutLead(lead.id, "Customer", "VOICE", "Asked not to be called");
    } else if (customerText) {
      await onCustomerReply(lead.id, "VOICE");
      await rescoreLead(lead.id);
    }
  }
  await prisma.activity.create({
    data: { leadId: lead.id, type: "CALL", actor: "Tara voice", payloadJson: JSON.stringify({ callId: call.id, status, durationSec, reason }) },
  });
  await notifyOwner(
    lead.ownerId,
    status === "COMPLETED" ? `Call finished: ${lead.name}` : `Call not answered: ${lead.name}`,
    summary ?? reason,
    `/crm/leads/${lead.id}`
  );
  return true;
}
