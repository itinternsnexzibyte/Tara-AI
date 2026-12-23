import { prisma, type Lead } from "@tara/db";
import { logger } from "../../config.js";
import { getVoice } from "../../lib/providers.js";
import { notifyOwner } from "../messaging/notify.js";
import { callingWindow, contactBlock, placeCall } from "../messaging/service.js";
import { istDateAt, refreshNextFollowUp } from "./sequence.js";

const TITLE = "Call back: ";
/** What the visitor is promised. */
const PROMISE_MINUTES = 5;
/** Tara dials earlier, so that the promise holds even when a check runs late. */
const TARA_MINUTES = 3;
const SCHEDULED = "CALL_SCHEDULED";

/** `minutes` from now, or that long after calling hours next begin. */
export async function nextCallTime(minutes: number, now = new Date()): Promise<Date> {
  const soon = new Date(now.getTime() + minutes * 60_000);
  const { open, start } = await callingWindow(soon);
  if (open) return soon;
  const today = istDateAt(0, start, now);
  return new Date((today > now ? today : istDateAt(1, start, now)).getTime() + minutes * 60_000);
}

/**
 * Plans the call a visitor asked for and says by when they will be called. Tara dials when calling is connected;
 * otherwise it is an urgent task for the lead's executive. Null when no call may be promised.
 */
export async function scheduleCallback(lead: Lead, message?: string, now = new Date()): Promise<Date | null> {
  if (await contactBlock(lead, "VOICE")) return null;
  const recent = await prisma.followUp.findFirst({
    where: { leadId: lead.id, title: { startsWith: TITLE }, OR: [{ status: "PENDING" }, { createdAt: { gte: new Date(now.getTime() - 3_600_000) } }] },
    orderBy: { createdAt: "desc" },
  });
  // Sending the form again must not make the phone ring again
  if (recent) return recent.status === "PENDING" && recent.dueAt > now ? recent.dueAt : null;

  // Anyone can type any number here, so Tara only dials Indian mobiles by herself
  const byTara = getVoice().isConfigured() && /^\+91[6-9]\d{9}$/.test(lead.phone);
  const promised = await nextCallTime(PROMISE_MINUTES, now);
  await prisma.followUp.create({
    data: {
      leadId: lead.id,
      ownerId: lead.ownerId,
      title: `${TITLE}${lead.name} asked for a call`,
      channel: "VOICE",
      dueAt: byTara ? await nextCallTime(TARA_MINUTES, now) : promised,
      priority: "URGENT",
      notes: message || null,
      deliveryStatus: byTara ? SCHEDULED : null,
    },
  });
  await refreshNextFollowUp(lead.id);
  if (!byTara) {
    const by = promised.toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
    await notifyOwner(lead.ownerId, `Call ${lead.name} by ${by}`, "They filled in the website's opening form and were told to expect a call.", `/crm/leads/${lead.id}`);
  }
  return promised;
}

/** Dials the calls that are due. One that cannot be made goes to the executive at once. */
export async function runCallbacks(now = new Date()): Promise<{ called: number; handedToStaff: number }> {
  const stats = { called: 0, handedToStaff: 0 };
  const due = await prisma.followUp.findMany({
    where: { status: "PENDING", deliveryStatus: SCHEDULED, dueAt: { lte: now } },
    include: { lead: true },
    orderBy: { dueAt: "asc" },
    take: 50,
  });
  for (const f of due) {
    // Claimed first, so two servers never dial the same person
    const claimed = await prisma.followUp.updateMany({
      where: { id: f.id, status: "PENDING", deliveryStatus: SCHEDULED },
      data: { deliveryStatus: "CALLING", attempts: { increment: 1 }, lastAttemptAt: now },
    });
    if (claimed.count === 0) continue;
    let problem = "";
    try {
      const { call, provider } = await placeCall({ leadId: f.leadId, language: f.lead.language as "en" | "te", actor: "Tara automation" });
      if (call.status !== "QUEUED") problem = provider.error || "The call could not be started.";
    } catch (err) {
      problem = err instanceof Error ? err.message : "The call could not be started.";
    }
    if (!problem) {
      await prisma.followUp.update({ where: { id: f.id }, data: { status: "COMPLETED", deliveryStatus: "SENT", outcome: "Tara called" } });
      await refreshNextFollowUp(f.leadId);
      stats.called++;
      continue;
    }
    logger.warn({ leadId: f.leadId, problem }, "A promised call could not be made");
    await prisma.followUp.update({ where: { id: f.id }, data: { deliveryStatus: "FAILED", notes: [f.notes, `Tara could not call: ${problem}`].filter(Boolean).join("\n").slice(0, 1900) } });
    await notifyOwner(f.ownerId, `Call ${f.lead.name} now`, "They were promised a call and Tara could not make it.", `/crm/leads/${f.leadId}`);
    stats.handedToStaff++;
  }
  return stats;
}
