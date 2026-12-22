import { prisma, type Lead } from "@tara/db";
import { getSetting } from "../settings/service.js";

/** `day` days from now at HH:MM India time. */
export function istDateAt(day: number, hhmm: string, from = new Date()): Date {
  const ist = new Date(from.getTime() + 5.5 * 3_600_000 + day * 86_400_000);
  const [h, m] = hhmm.split(":").map(Number);
  return new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate(), h, m) - 5.5 * 3_600_000);
}

export async function scheduleSequence(lead: Pick<Lead, "id" | "name" | "ownerId" | "configuration" | "optedOut">): Promise<void> {
  const cfg = await getSetting("followUps");
  if (!cfg.enabled || lead.optedOut) return;
  const steps = [...cfg.steps].sort((a, b) => a.day - b.day);
  await prisma.followUp.createMany({
    data: steps.map((s) => ({
      leadId: lead.id,
      ownerId: lead.ownerId,
      title: `Day ${s.day} follow-up — ${lead.name} (${lead.configuration || "Property"})`,
      channel: s.channel,
      dueAt: istDateAt(s.day, cfg.sendTime),
      automated: true,
      sequenceDay: s.day,
    })),
  });
  await refreshNextFollowUp(lead.id);
}

export async function refreshNextFollowUp(leadId: string): Promise<void> {
  const next = await prisma.followUp.findFirst({ where: { leadId, status: "PENDING" }, orderBy: { dueAt: "asc" } });
  await prisma.lead.update({ where: { id: leadId }, data: { nextFollowUpAt: next?.dueAt ?? null, followUpRequired: Boolean(next) } });
}

/** Ends the automatic sequence; follow-ups that staff created stay. */
export async function stopSequence(leadId: string, reason: string): Promise<number> {
  const { count } = await prisma.followUp.updateMany({
    where: { leadId, status: "PENDING", automated: true },
    data: { status: "CANCELLED", outcome: reason },
  });
  if (count > 0) await refreshNextFollowUp(leadId);
  return count;
}

/** When a customer answers, the sequence stops and the owner gets one task instead. */
export async function onCustomerReply(leadId: string, channel: string): Promise<void> {
  const stopped = await stopSequence(leadId, `Stopped: customer replied on ${channel}`);
  if (stopped === 0) return;
  const lead = await prisma.lead.findUnique({ where: { id: leadId } });
  if (!lead || lead.optedOut) return;
  await prisma.followUp.create({
    data: {
      leadId,
      ownerId: lead.ownerId,
      title: `Respond to ${lead.name}'s reply on ${channel}`,
      channel: channel === "EMAIL" ? "EMAIL" : channel === "VOICE" ? "VOICE" : "WHATSAPP",
      dueAt: new Date(Date.now() + 4 * 3_600_000),
      priority: "HIGH",
    },
  });
  await refreshNextFollowUp(leadId);
}
