import { prisma } from "@tara/db";
import { env, logger } from "../../config.js";
import { getEmail, getVoice, getWhatsApp } from "../../lib/providers.js";
import { AppError } from "../../middleware/error.js";
import { notifyOwner } from "../messaging/notify.js";
import { callingWindow, contactBlock, placeCall, sendToLead, type OutboundChannel } from "../messaging/service.js";
import { getSetting } from "../settings/service.js";
import { runCallbacks } from "./callback.js";
import { refreshNextFollowUp, stopSequence } from "./sequence.js";
import { PLACE, placeName } from "../operations/place.js";

export async function expireOverdueHolds(now = new Date()): Promise<number> {
  const overdue = await prisma.holdRequest.findMany({ where: { status: "APPROVED", expiresAt: { lte: now } } });
  for (const h of overdue) {
    await prisma.$transaction(async (tx) => {
      await tx.holdRequest.update({ where: { id: h.id }, data: { status: "EXPIRED" } });
      const freed = await tx.unit.updateMany({
        where: { id: h.unitId, status: "RESERVED" },
        data: { status: "AVAILABLE", version: { increment: 1 } },
      });
      if (freed.count > 0) {
        await tx.unitHistory.create({ data: { unitId: h.unitId, fromStatus: "RESERVED", toStatus: "AVAILABLE", note: "Hold expired" } });
      }
    });
  }
  return overdue.length;
}

const isConfigured = (channel: string) =>
  channel === "VOICE" ? getVoice().isConfigured() : channel === "EMAIL" ? getEmail().isConfigured() : getWhatsApp().isConfigured();

/** Hands an automatic step to its owner as an ordinary task, saying why it was not sent. */
async function handToStaff(id: string, deliveryStatus: string, note: string) {
  await prisma.followUp.update({ where: { id }, data: { automated: false, deliveryStatus, notes: note } });
}

async function runFollowUps(now: Date) {
  const cfg = await getSetting("followUps");
  const stats = { sent: 0, failed: 0, stopped: 0, handedToStaff: 0 };
  const due = await prisma.followUp.findMany({
    where: { automated: true, status: "PENDING", dueAt: { lte: now } },
    include: { lead: { include: { conversations: { where: { status: "HANDED_OFF" }, take: 1 } } } },
    orderBy: { dueAt: "asc" },
    take: 100,
  });

  for (const f of due) {
    const lead = f.lead;
    if (lead.optedOut || lead.archivedAt || ["CONVERTED", "LOST"].includes(lead.stage) || lead.conversations.length > 0) {
      stats.stopped += await stopSequence(
        lead.id,
        lead.conversations.length > 0 ? "Stopped: a staff member is handling this customer" : "Stopped: lead is closed or opted out"
      );
      continue;
    }
    if (!cfg.autoSend) {
      await handToStaff(f.id, "MANUAL", "Automatic sending is off. Contact the customer and mark this complete.");
      stats.handedToStaff++;
      continue;
    }
    const channel = f.channel as OutboundChannel;
    const block = await contactBlock(lead, channel);
    if (block) {
      await handToStaff(f.id, block.code, `Not sent: ${block.message}`);
      stats.handedToStaff++;
      continue;
    }
    if (!isConfigured(channel)) {
      await handToStaff(f.id, "PROVIDER_NOT_CONFIGURED", `Not sent: ${channel} is not connected.`);
      stats.handedToStaff++;
      continue;
    }
    if (f.lastAttemptAt && f.lastAttemptAt.getTime() > now.getTime() - cfg.retryMinutes * 60_000) continue;
    if (env.NODE_ENV !== "test" && !(await callingWindow(now)).open) continue;

    const template =
      channel === "VOICE"
        ? null
        : ((await prisma.messageTemplate.findFirst({
            where: { channel, purpose: "FOLLOW_UP", status: "APPROVED", language: lead.language },
            orderBy: { updatedAt: "desc" },
          })) ??
          (await prisma.messageTemplate.findFirst({
            where: { channel, purpose: "FOLLOW_UP", status: "APPROVED" },
            orderBy: { updatedAt: "desc" },
          })));
    if (channel !== "VOICE" && !template) {
      await handToStaff(f.id, "NO_TEMPLATE", `Not sent: approve a ${channel} follow-up template first.`);
      stats.handedToStaff++;
      continue;
    }

    // Claim the attempt so two API instances never send the same message
    const claimed = await prisma.followUp.updateMany({
      where: { id: f.id, status: "PENDING", attempts: f.attempts },
      data: { attempts: { increment: 1 }, lastAttemptAt: now },
    });
    if (claimed.count === 0) continue;

    let status = "FAILED";
    let messageId: string | null = null;
    let error = "";
    try {
      if (channel === "VOICE") {
        const r = await placeCall({ leadId: lead.id, language: lead.language as "en" | "te", actor: "Tara automation" });
        status = r.call.status === "QUEUED" ? "SENT" : r.call.status;
        error = r.provider.error ?? "";
      } else {
        const r = await sendToLead({ lead, channel, templateId: template!.id, actor: "Tara automation", sender: "TARA" });
        status = r.provider.status;
        messageId = r.message.id;
        error = r.provider.error ?? "";
      }
    } catch (err) {
      error = err instanceof Error ? err.message : "Unknown error";
    }

    if (status === "SENT") {
      await prisma.followUp.update({
        where: { id: f.id },
        data: { status: "COMPLETED", deliveryStatus: "SENT", messageId, outcome: "Sent automatically" },
      });
      await refreshNextFollowUp(lead.id);
      stats.sent++;
    } else {
      stats.failed++;
      if (f.attempts + 1 >= cfg.maxAttempts) {
        await handToStaff(f.id, "FAILED", `Not sent after ${f.attempts + 1} attempts: ${error}`.slice(0, 900));
        await notifyOwner(f.ownerId, `Follow-up could not be sent: ${lead.name}`, error.slice(0, 200), `/crm/leads/${lead.id}`);
      } else {
        await prisma.followUp.update({ where: { id: f.id }, data: { deliveryStatus: "RETRYING", notes: error.slice(0, 900) } });
      }
    }
  }
  return stats;
}

async function remindOverdue(now: Date) {
  const items = await prisma.followUp.findMany({
    where: { status: "PENDING", automated: false, dueAt: { lte: now }, remindedAt: null },
    include: { lead: { select: { id: true, name: true } } },
    take: 200,
  });
  for (const f of items) {
    await notifyOwner(f.ownerId, `Follow-up due: ${f.lead.name}`, f.title, `/crm/leads/${f.lead.id}`);
    await prisma.followUp.update({ where: { id: f.id }, data: { remindedAt: now } });
  }
  return items.length;
}

async function remindVisits(now: Date) {
  const cfg = await getSetting("visits");
  const visits = await prisma.siteVisit.findMany({
    where: {
      status: { in: ["SCHEDULED", "CONFIRMED", "RESCHEDULED"] },
      reminderSentAt: null,
      slotAt: { gte: now, lte: new Date(now.getTime() + cfg.reminderHours * 3_600_000) },
    },
    include: { lead: true, ...PLACE },
    take: 100,
  });
  let customers = 0;
  for (const v of visits) {
    const claimed = await prisma.siteVisit.updateMany({ where: { id: v.id, reminderSentAt: null }, data: { reminderSentAt: now } });
    if (claimed.count === 0) continue;
    const when = v.slotAt.toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" });
    await notifyOwner(v.ownerId, `Site visit coming up: ${v.lead.name}`, `${placeName(v)}, ${when}`, "/crm/site-visits");
    if (!cfg.sendCustomerReminders || !getWhatsApp().isConfigured()) continue;
    const tpl = await prisma.messageTemplate.findFirst({
      where: { channel: "WHATSAPP", purpose: "VISIT_REMINDER", status: "APPROVED" },
      orderBy: { updatedAt: "desc" },
    });
    if (!tpl) continue;
    try {
      const r = await sendToLead({ lead: v.lead, channel: "WHATSAPP", templateId: tpl.id, visitAt: v.slotAt, actor: "Tara automation", sender: "TARA" });
      if (r.provider.status === "SENT") customers++;
    } catch (err) {
      if (!(err instanceof AppError)) throw err; // no consent or opted out: staff were already told
    }
  }
  return { staff: visits.length, customers };
}

let running = false;

export async function runAutomationTick(now = new Date()) {
  if (running) return null;
  running = true;
  try {
    const holdsExpired = await expireOverdueHolds(now);
    const callbacks = await runCallbacks(now);
    const followUps = await runFollowUps(now);
    const overdueReminders = await remindOverdue(now);
    const visitReminders = await remindVisits(now);
    return { holdsExpired, callbacks, followUps, overdueReminders, visitReminders };
  } finally {
    running = false;
  }
}

export function startAutomation(intervalMs = 5 * 60_000): NodeJS.Timeout {
  const tick = () =>
    runAutomationTick()
      .then((r) => logger.debug({ r }, "Automation tick"))
      .catch((err) => logger.error({ err }, "Automation tick failed"));
  setTimeout(tick, 20_000).unref();
  // Promised calls cannot wait for the slower round
  setInterval(() => void runCallbacks().catch((err) => logger.error({ err }, "Promised calls failed")), 30_000).unref();
  const timer = setInterval(tick, intervalMs);
  timer.unref();
  return timer;
}
