import { prisma } from "@tara/db";

/**
 * Automated follow-up sequence (Day 1, Day 2, Day 4, Day 7).
 * Stops automatically when lead replies, opts out, converts, or is lost.
 */
export const DEFAULT_SEQUENCE_DAYS = [1, 2, 4, 7] as const;

export async function scheduleFollowUpSequence(leadId: string, ownerId: string | null) {
  const lead = await prisma.lead.findUnique({ where: { id: leadId } });
  if (!lead || lead.optedOut) return [];

  const created = [];
  for (const day of DEFAULT_SEQUENCE_DAYS) {
    const dueAt = new Date(Date.now() + day * 86_400_000);
    dueAt.setHours(10, 30, 0, 0);
    const fu = await prisma.followUp.create({
      data: {
        leadId,
        ownerId: ownerId || lead.ownerId,
        title: `Day ${day} follow-up — ${lead.name} (${lead.configuration || "Property"})`,
        channel: day === 1 ? "WHATSAPP" : "VOICE",
        dueAt,
        status: "PENDING",
      },
    });
    created.push(fu);
  }
  return created;
}

export async function cancelPendingSequence(leadId: string, reason: string) {
  return prisma.followUp.updateMany({
    where: { leadId, status: "PENDING" },
    data: { status: "CANCELLED", outcome: reason },
  });
}
