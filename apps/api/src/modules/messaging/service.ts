import { prisma, type Lead } from "@tara/db";
import { renderTemplate, TEMPLATE_VARIABLES } from "@tara/shared";
import { env } from "../../config.js";
import { getEmail, getVoice, getWhatsApp } from "../../lib/providers.js";
import { AppError } from "../../middleware/error.js";

export type OutboundChannel = "WHATSAPP" | "SMS" | "EMAIL" | "VOICE";

/** The latest consent record for the channel (or for ALL channels) decides. */
export async function hasConsent(leadId: string, channel: OutboundChannel): Promise<boolean> {
  const latest = await prisma.consent.findFirst({
    where: { leadId, channel: { in: [channel, "ALL"] } },
    orderBy: { createdAt: "desc" },
  });
  return latest?.granted ?? false;
}

/** Why this lead may not be contacted on this channel, or null when they may. */
export async function contactBlock(
  lead: Pick<Lead, "id" | "optedOut" | "dndRegistered" | "email" | "archivedAt">,
  channel: OutboundChannel
): Promise<{ code: string; message: string } | null> {
  if (lead.optedOut) return { code: "LEAD_OPTED_OUT", message: "This customer has opted out and cannot be contacted." };
  if (lead.archivedAt) return { code: "LEAD_ARCHIVED", message: "This lead is archived." };
  if (lead.dndRegistered && channel !== "EMAIL") {
    return { code: "LEAD_DND_REGISTERED", message: "This lead is on the Do Not Disturb list and cannot be called or messaged." };
  }
  if (channel === "EMAIL" && !lead.email) return { code: "NO_EMAIL", message: "This lead has no email address." };
  if (!(await hasConsent(lead.id, channel))) {
    return { code: "CONSENT_REQUIRED", message: "Recorded customer consent for this channel is required first." };
  }
  return null;
}

export async function callingWindow(now = new Date()): Promise<{ open: boolean; start: string; label: string }> {
  const config = await prisma.aiAgentConfig.findUnique({ where: { id: "default" } });
  const start = config?.callingWindowStart || "09:30";
  const end = config?.callingWindowEnd || "19:30";
  const hhmm = new Date(now.getTime() + 5.5 * 3_600_000).toISOString().slice(11, 16);
  return { open: hhmm >= start && hhmm <= end, start, label: `${start}–${end} IST (currently ${hhmm} IST)` };
}

export async function getOrCreateConversation(lead: Pick<Lead, "id" | "projectId">, channel: string) {
  const existing = await prisma.conversation.findFirst({ where: { leadId: lead.id, channel }, orderBy: { updatedAt: "desc" } });
  return (
    existing ??
    (await prisma.conversation.create({ data: { leadId: lead.id, projectId: lead.projectId, channel, status: "ACTIVE" } }))
  );
}

export async function templateVariables(leadId: string, visitAt?: Date) {
  const lead = await prisma.lead.findUniqueOrThrow({
    where: { id: leadId },
    include: { project: { include: { location: true } }, owner: { select: { name: true } } },
  });
  return {
    name: lead.name,
    project: lead.project?.name ?? "our projects",
    location: lead.project?.location.name ?? lead.preferredLocation ?? "Hyderabad",
    configuration: lead.configuration ?? "property",
    executive: lead.owner?.name ?? "our sales team",
    visit_time: visitAt
      ? visitAt.toLocaleString("en-IN", { timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })
      : "",
  };
}

export interface SendInput {
  lead: Lead;
  channel: "WHATSAPP" | "SMS" | "EMAIL";
  body?: string;
  subject?: string;
  templateId?: string;
  visitAt?: Date;
  actor: string;
  sender: "HUMAN" | "TARA";
}

/** Checks consent, sends through the configured provider and records exactly what happened. */
export async function sendToLead(input: SendInput) {
  const { lead, channel } = input;
  const block = await contactBlock(lead, channel);
  if (block) throw new AppError(400, block.code, block.message);

  let content = input.body ?? "";
  let subject = input.subject;
  let providerTemplate: { id: string; language: "en" | "te"; parameters: string[] } | null = null;
  if (input.templateId) {
    const tpl = await prisma.messageTemplate.findUnique({ where: { id: input.templateId } });
    if (!tpl || tpl.status !== "APPROVED") throw new AppError(400, "TEMPLATE_NOT_APPROVED", "Choose an approved template.");
    if (tpl.channel !== channel) throw new AppError(400, "TEMPLATE_CHANNEL", "This template is for another channel.");
    const vars = await templateVariables(lead.id, input.visitAt);
    content = renderTemplate(tpl.body, vars);
    subject = tpl.subject ? renderTemplate(tpl.subject, vars) : subject;
    if (channel === "WHATSAPP" && tpl.providerTemplateId) {
      const used = [...tpl.body.matchAll(/\{\{\s*(\w+)\s*\}\}/g)]
        .map((m) => m[1] as (typeof TEMPLATE_VARIABLES)[number])
        .filter((k) => TEMPLATE_VARIABLES.includes(k));
      providerTemplate = { id: tpl.providerTemplateId, language: tpl.language as "en" | "te", parameters: used.map((k) => vars[k] || "-") };
    }
  }
  if (!content.trim()) throw new AppError(400, "EMPTY_MESSAGE", "Write a message first.");

  const result =
    channel === "EMAIL"
      ? await getEmail()
          .sendEmail({
            to: lead.email!,
            subject: subject || "Your property enquiry",
            html: content.split("\n").map((l) => `<p>${l.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!)}</p>`).join(""),
            text: content,
          })
          .catch((e: Error) => ({ configured: true, status: "FAILED" as const, error: e.message, providerMessageId: undefined }))
      : channel === "SMS"
        ? await getWhatsApp().sendSms(lead.phone, content)
        : providerTemplate
          ? await getWhatsApp().sendTemplate(lead.phone, providerTemplate)
          : await getWhatsApp().sendText(lead.phone, content);

  const conversation = await getOrCreateConversation(lead, channel);
  const message = await prisma.message.create({
    data: {
      conversationId: conversation.id,
      sender: input.sender,
      content,
      providerId: result.providerMessageId || null,
      status: result.status,
      error: result.error ?? null,
      templateId: input.templateId ?? null,
    },
  });
  await prisma.conversation.update({ where: { id: conversation.id }, data: { updatedAt: new Date() } });
  await prisma.activity.create({
    data: {
      leadId: lead.id,
      type: `${channel}_MESSAGE`,
      actor: input.actor,
      payloadJson: JSON.stringify({ channel, status: result.status, preview: content.slice(0, 80) }),
    },
  });
  if (result.status === "SENT") await prisma.lead.update({ where: { id: lead.id }, data: { lastContactAt: new Date() } });
  return { message, provider: result };
}

export async function placeCall(input: { leadId: string; language: "en" | "te"; actor: string }) {
  const lead = await prisma.lead.findUnique({ where: { id: input.leadId }, include: { project: { select: { name: true } } } });
  if (!lead) throw new AppError(404, "LEAD_NOT_FOUND", "Lead not found.");
  const block = await contactBlock(lead, "VOICE");
  if (block) throw new AppError(400, block.code, block.message);

  const recent = await prisma.call.findFirst({
    where: { leadId: lead.id, status: { in: ["QUEUED", "IN_PROGRESS"] }, createdAt: { gte: new Date(Date.now() - 5 * 60_000) } },
  });
  if (recent) throw new AppError(409, "DUPLICATE_CALL_JOB", "A call for this lead was already queued in the last 5 minutes.");

  if (env.NODE_ENV !== "test") {
    const window = await callingWindow();
    if (!window.open) throw new AppError(400, "OUTSIDE_CALLING_WINDOW", `AI calls are allowed only ${window.label}.`);
  }

  const provider = await getVoice().initiateCall({
    toE164: lead.phone,
    leadId: lead.id,
    language: input.language,
    customerName: lead.name,
    projectName: lead.project?.name,
    contextSummary: lead.aiSummary || `${lead.configuration || "Property"} enquiry`,
  });
  const call = await prisma.call.create({
    data: {
      leadId: lead.id,
      providerCallId: provider.providerCallId || null,
      language: input.language,
      status: provider.status === "QUEUED_WITH_PROVIDER" ? "QUEUED" : provider.status,
      outcome: provider.error || "Queued with voice provider",
    },
  });
  await prisma.activity.create({
    data: {
      leadId: lead.id,
      type: "CALL",
      actor: input.actor,
      payloadJson: JSON.stringify({ callId: call.id, status: call.status, language: input.language }),
    },
  });
  return { call, provider };
}
