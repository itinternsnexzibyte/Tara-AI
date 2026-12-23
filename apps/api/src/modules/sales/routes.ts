import { Router } from "express";
import { z } from "zod";
import { prisma } from "@tara/db";
import { formatPriceInr } from "@tara/shared";
import { requireAuth } from "../../middleware/auth.js";
import { AppError, asyncHandler } from "../../middleware/error.js";
import { requirePermission } from "../access/permissions.js";
import { assertCanAccessLead, getManagerTeamIds, isAdminRole, isExecutiveRole } from "../access/scope.js";
import { stopSequence } from "../automation/sequence.js";

const createSaleSchema = z.object({
  leadId: z.string().min(1),
  projectId: z.string().min(1),
  unitId: z.string().optional(),
  amountPaise: z.number().int().positive(),
  status: z.enum(["BOOKED", "SOLD"]).default("BOOKED"),
  notes: z.string().trim().max(500).optional(),
});
const updateSaleSchema = z.object({
  status: z.enum(["SOLD", "CANCELLED"]),
  cancelReason: z.string().trim().max(300).optional(),
});

export const salesRouter = Router();

salesRouter.get(
  "/sales",
  requireAuth,
  requirePermission("sales.view"),
  asyncHandler(async (req, res) => {
    const user = req.user!;
    const where = isAdminRole(user.role)
      ? {}
      : { executiveId: isExecutiveRole(user.role) ? user.id : { in: await getManagerTeamIds(user.id) } };
    const sales = await prisma.sale.findMany({ where, orderBy: { closedAt: "desc" } });
    const ids = (pick: (s: (typeof sales)[number]) => string | null) => ({ id: { in: sales.map(pick).filter((v): v is string => Boolean(v)) } });
    const [leads, projects, units, users] = await Promise.all([
      prisma.lead.findMany({ where: ids((s) => s.leadId), select: { id: true, name: true, phone: true } }),
      prisma.project.findMany({ where: ids((s) => s.projectId), select: { id: true, name: true } }),
      prisma.unit.findMany({ where: ids((s) => s.unitId), select: { id: true, number: true, config: true } }),
      prisma.user.findMany({ where: ids((s) => s.executiveId), select: { id: true, name: true } }),
    ]);
    const by = <T extends { id: string }>(rows: T[], id: string | null) => rows.find((r) => r.id === id) ?? null;
    res.json({
      items: sales.map((s) => ({
        ...s,
        lead: by(leads, s.leadId),
        project: by(projects, s.projectId),
        unit: by(units, s.unitId),
        executive: by(users, s.executiveId),
      })),
      totalRevenuePaise: sales.filter((s) => s.status !== "CANCELLED").reduce((sum, s) => sum + s.amountPaise, 0),
    });
  })
);

salesRouter.post(
  "/sales",
  requireAuth,
  requirePermission("sales.record"),
  asyncHandler(async (req, res) => {
    const input = createSaleSchema.parse(req.body);
    const user = req.user!;
    const lead = await prisma.lead.findUnique({ where: { id: input.leadId } });
    if (!lead) throw new AppError(404, "LEAD_NOT_FOUND", "Lead not found.");
    await assertCanAccessLead(user, lead);

    const sale = await prisma.$transaction(async (tx) => {
      if (input.unitId) {
        const unit = await tx.unit.findUnique({ where: { id: input.unitId } });
        if (!unit || unit.projectId !== input.projectId) throw new AppError(404, "UNIT_NOT_FOUND", "Unit not found in this project.");
        const hold = await tx.holdRequest.findFirst({ where: { unitId: unit.id, status: "APPROVED" } });
        if (hold && hold.leadId !== lead.id && hold.requesterPhone !== lead.phone) {
          throw new AppError(409, "UNIT_CONFLICT", `This unit is on hold for ${hold.requesterName}. Release the hold first.`);
        }
        // Conditional update: of two people booking the same unit at once, only one succeeds
        const claimed = await tx.unit.updateMany({
          where: { id: unit.id, status: { in: ["AVAILABLE", "RESERVED"] } },
          data: { status: input.status, version: { increment: 1 } },
        });
        if (claimed.count === 0) throw new AppError(409, "UNIT_CONFLICT", `This unit is already ${unit.status.toLowerCase()}.`);
        if (hold) await tx.holdRequest.update({ where: { id: hold.id }, data: { status: "RELEASED", reviewNote: "Unit booked" } });
        await tx.unitHistory.create({
          data: { unitId: unit.id, fromStatus: unit.status, toStatus: input.status, actorUserId: user.id, note: `Sale to ${lead.name}` },
        });
      }
      const created = await tx.sale.create({
        data: {
          leadId: lead.id,
          projectId: input.projectId,
          unitId: input.unitId || null,
          executiveId: lead.ownerId || user.id,
          amountPaise: input.amountPaise,
          status: input.status,
          notes: input.notes || null,
        },
      });
      await tx.lead.update({ where: { id: lead.id }, data: { stage: "CONVERTED", lostReason: null } });
      await tx.activity.create({
        data: {
          leadId: lead.id,
          type: "SALE_RECORDED",
          actor: user.name,
          payloadJson: JSON.stringify({ saleId: created.id, amount: formatPriceInr(input.amountPaise), status: input.status }),
        },
      });
      await tx.auditLog.create({
        data: {
          userId: user.id,
          action: "SALE_RECORDED",
          entityType: "SALE",
          entityId: created.id,
          detailJson: JSON.stringify({ leadId: lead.id, amountPaise: input.amountPaise }),
        },
      });
      return created;
    });
    await stopSequence(lead.id, "Stopped: lead converted");
    res.status(201).json({ sale });
  })
);

salesRouter.patch(
  "/sales/:id",
  requireAuth,
  requirePermission("sales.cancel"),
  asyncHandler(async (req, res) => {
    const input = updateSaleSchema.parse(req.body);
    const user = req.user!;
    const existing = await prisma.sale.findUnique({ where: { id: String(req.params.id) } });
    if (!existing) throw new AppError(404, "NOT_FOUND", "Sale not found.");
    const lead = await prisma.lead.findUnique({ where: { id: existing.leadId } });
    if (lead) await assertCanAccessLead(user, lead);
    if (existing.status !== "BOOKED" && !(existing.status === "SOLD" && input.status === "CANCELLED")) {
      throw new AppError(409, "SALE_CLOSED", `This sale is already ${existing.status.toLowerCase()}.`);
    }
    if (input.status === "CANCELLED" && !input.cancelReason) {
      throw new AppError(400, "REASON_REQUIRED", "Say why the sale was cancelled.", { cancelReason: "Required" });
    }
    const cancelled = input.status === "CANCELLED";
    const sale = await prisma.$transaction(async (tx) => {
      const next = await tx.sale.update({
        where: { id: existing.id },
        data: { status: input.status, ...(cancelled ? { cancelledAt: new Date(), cancelReason: input.cancelReason } : {}) },
      });
      if (existing.unitId) {
        const toStatus = cancelled ? "AVAILABLE" : "SOLD";
        await tx.unit.update({ where: { id: existing.unitId }, data: { status: toStatus, version: { increment: 1 } } });
        await tx.unitHistory.create({
          data: { unitId: existing.unitId, fromStatus: existing.status, toStatus, actorUserId: user.id, note: input.cancelReason ?? "Sale completed" },
        });
      }
      const others = await tx.sale.count({ where: { leadId: existing.leadId, status: { not: "CANCELLED" } } });
      if (cancelled && others === 0) await tx.lead.updateMany({ where: { id: existing.leadId, stage: "CONVERTED" }, data: { stage: "NEGOTIATION" } });
      if (lead) {
        await tx.activity.create({
          data: { leadId: lead.id, type: `SALE_${input.status}`, actor: user.name, payloadJson: JSON.stringify({ saleId: existing.id, reason: input.cancelReason }) },
        });
      }
      await tx.auditLog.create({
        data: { userId: user.id, action: `SALE_${input.status}`, entityType: "SALE", entityId: existing.id, detailJson: JSON.stringify({ reason: input.cancelReason }) },
      });
      return next;
    });
    res.json({ sale });
  })
);
