import { prisma } from "@tara/db";
import { AppError } from "../../middleware/error.js";
import { deleteSubmission } from "../submissions/service.js";

export async function exportLeadData(leadId: string) {
  const lead = await prisma.lead.findUnique({
    where: { id: leadId },
    include: {
      project: { select: { name: true } },
      consents: true,
      activities: true,
      followUps: true,
      siteVisits: true,
      calls: true,
      conversations: { include: { messages: true } },
    },
  });
  if (!lead) throw new AppError(404, "LEAD_NOT_FOUND", "Lead not found.");
  const [sales, holds, submissions] = await Promise.all([
    prisma.sale.findMany({ where: { leadId } }),
    prisma.holdRequest.findMany({ where: { OR: [{ leadId }, { requesterPhone: lead.phone }] } }),
    prisma.propertySubmission.findMany({ where: { phone: lead.phone } }),
  ]);
  return { exportedAt: new Date().toISOString(), lead, sales, holds, submissions };
}

/**
 * Removes a customer's personal data. A lead with a sale keeps an anonymous row, because the sale is a
 * financial record; every other lead is deleted completely.
 */
export async function eraseLead(leadId: string, userId: string): Promise<{ erased: true; keptForSale: boolean }> {
  const lead = await prisma.lead.findUnique({ where: { id: leadId } });
  if (!lead) throw new AppError(404, "LEAD_NOT_FOUND", "Lead not found.");
  const submissions = await prisma.propertySubmission.findMany({ where: { phone: lead.phone }, select: { id: true } });
  const keptForSale = (await prisma.sale.count({ where: { leadId } })) > 0;
  await prisma.$transaction(async (tx) => {
    const byLead = { where: { leadId } };
    await tx.conversation.deleteMany(byLead);
    await tx.call.deleteMany(byLead);
    await tx.activity.deleteMany(byLead);
    await tx.followUp.deleteMany(byLead);
    await tx.siteVisit.deleteMany(byLead);
    await tx.consent.deleteMany(byLead);
    await tx.duplicateCandidate.deleteMany({ where: { OR: [{ leadId }, { matchLeadId: leadId }] } });
    await tx.notification.deleteMany({ where: { linkUrl: `/crm/leads/${leadId}` } });
    await tx.holdRequest.updateMany({
      where: { OR: [{ leadId }, { requesterPhone: lead.phone }] },
      data: { requesterName: "Erased customer", requesterPhone: "erased", notes: null, leadId: null },
    });
    // Stored provider events may repeat the phone number inside their payload
    await tx.webhookEvent.updateMany({ where: { payloadJson: { contains: lead.phone.replace(/\D/g, "").slice(-10) } }, data: { payloadJson: '{"erased":true}' } });
    if (keptForSale) {
      await tx.lead.update({
        where: { id: leadId },
        data: {
          name: "Erased customer", phone: `erased-${leadId}`, email: null, aiSummary: null, objections: null, nextAction: null,
          scoreReason: null, preferredContactTime: null, platformLeadId: null, optedOut: true, archivedAt: new Date(), nextFollowUpAt: null,
        },
      });
    } else {
      await tx.lead.delete({ where: { id: leadId } });
    }
    await tx.auditLog.create({
      data: { userId, action: "CUSTOMER_DATA_ERASED", entityType: "LEAD", entityId: leadId, detailJson: JSON.stringify({ keptForSale }) },
    });
  }, { timeout: 30_000 });
  // The properties they sent in hold their name, number and private photos too
  for (const { id } of submissions) await deleteSubmission(id, userId);
  return { erased: true, keptForSale };
}
