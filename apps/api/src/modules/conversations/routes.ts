import { Router } from "express";
import { z } from "zod";
import { prisma } from "@tara/db";
import type { AuthUser } from "../../middleware/auth.js";
import { requireAuth } from "../../middleware/auth.js";
import { AppError, asyncHandler } from "../../middleware/error.js";
import { requirePermission } from "../access/permissions.js";
import { assertCanAccessLead, buildLeadRelationWhere, isExecutiveRole } from "../access/scope.js";
import { stopSequence } from "../automation/sequence.js";
import { sendToLead } from "../messaging/service.js";

export const conversationsRouter = Router();
const view = [requireAuth, requirePermission("conversations.view")];
const reply = [requireAuth, requirePermission("conversations.reply")];

/** Anonymous website chats have no owner, so managers and admins see them. */
async function scope(user: AuthUser) {
  const own = await buildLeadRelationWhere(user);
  if (Object.keys(own).length === 0) return {};
  return { OR: [own, { assignedToId: user.id }, ...(isExecutiveRole(user.role) ? [] : [{ leadId: null }])] };
}

async function load(user: AuthUser, id: string) {
  const conversation = await prisma.conversation.findUnique({ where: { id }, include: { lead: true } });
  if (!conversation) throw new AppError(404, "NOT_FOUND", "Conversation not found.");
  if (conversation.assignedToId === user.id) return conversation;
  if (conversation.lead) await assertCanAccessLead(user, conversation.lead);
  else if (isExecutiveRole(user.role)) throw new AppError(403, "FORBIDDEN", "This chat has not been assigned to you.");
  return conversation;
}

conversationsRouter.get(
  "/conversations",
  ...view,
  asyncHandler(async (req, res) => {
    const { status, channel } = req.query as { status?: string; channel?: string };
    const items = await prisma.conversation.findMany({
      where: {
        AND: [
          await scope(req.user!),
          status && status !== "ALL" ? { status } : {},
          channel && channel !== "ALL" ? { channel } : {},
          { messages: { some: {} } },
        ],
      },
      include: {
        lead: { select: { id: true, name: true, phone: true, optedOut: true } },
        messages: { orderBy: { createdAt: "desc" }, take: 5 },
      },
      orderBy: { updatedAt: "desc" },
      take: 100,
    });
    res.json({ items });
  })
);

conversationsRouter.get(
  "/conversations/:id",
  ...view,
  asyncHandler(async (req, res) => {
    const c = await load(req.user!, String(req.params.id));
    const [messages, assignee] = await Promise.all([
      prisma.message.findMany({ where: { conversationId: c.id }, orderBy: { createdAt: "asc" }, take: 500 }),
      c.assignedToId ? prisma.user.findUnique({ where: { id: c.assignedToId }, select: { id: true, name: true } }) : null,
    ]);
    const lastCustomer = [...messages].reverse().find((m) => ["CUSTOMER", "USER"].includes(m.sender));
    res.json({
      conversation: {
        ...c,
        messages,
        assignee,
        // WhatsApp only delivers typed messages within 24 hours of the customer's last one
        freeTextOpen: c.channel !== "WHATSAPP" || Boolean(lastCustomer && Date.now() - lastCustomer.createdAt.getTime() < 86_400_000),
      },
    });
  })
);

conversationsRouter.post(
  "/conversations/:id/take-over",
  ...reply,
  asyncHandler(async (req, res) => {
    const c = await load(req.user!, String(req.params.id));
    if (c.assignedToId && c.assignedToId !== req.user!.id && isExecutiveRole(req.user!.role)) {
      throw new AppError(409, "ALREADY_ASSIGNED", "A colleague is already handling this conversation.");
    }
    const conversation = await prisma.conversation.update({
      where: { id: c.id },
      data: { status: "HANDED_OFF", assignedToId: req.user!.id, handedOffAt: c.handedOffAt ?? new Date(), handoffReason: c.handoffReason ?? "Taken over by staff" },
    });
    if (c.leadId) {
      await stopSequence(c.leadId, `Stopped: ${req.user!.name} took over the conversation`);
      await prisma.activity.create({ data: { leadId: c.leadId, type: "HANDOFF", actor: req.user!.name, payloadJson: JSON.stringify({ channel: c.channel }) } });
    }
    res.json({ conversation });
  })
);

conversationsRouter.post(
  "/conversations/:id/reply",
  ...reply,
  asyncHandler(async (req, res) => {
    const input = z
      .object({ message: z.string().trim().max(2000).optional(), templateId: z.string().optional() })
      .refine((v) => v.message || v.templateId, "Write a message or choose a template")
      .parse(req.body);
    const c = await load(req.user!, String(req.params.id));
    if (c.assignedToId !== req.user!.id) throw new AppError(409, "NOT_ASSIGNED", "Take over this conversation before replying.");

    if (c.channel === "WEB_CHAT") {
      if (!input.message) throw new AppError(400, "EMPTY_MESSAGE", "Write a message first.");
      const message = await prisma.message.create({ data: { conversationId: c.id, sender: "HUMAN", content: input.message, status: "SENT" } });
      await prisma.conversation.update({ where: { id: c.id }, data: { updatedAt: new Date() } });
      res.status(201).json({ message });
      return;
    }
    if (!c.lead || !["WHATSAPP", "SMS", "EMAIL"].includes(c.channel)) throw new AppError(400, "CANNOT_REPLY", "Replies are not possible on this channel.");
    const result = await sendToLead({
      lead: c.lead,
      channel: c.channel as "WHATSAPP" | "SMS" | "EMAIL",
      body: input.message,
      templateId: input.templateId,
      actor: req.user!.name,
      sender: "HUMAN",
    });
    res.status(201).json(result);
  })
);

conversationsRouter.post(
  "/conversations/:id/release",
  ...reply,
  asyncHandler(async (req, res) => {
    const { close } = z.object({ close: z.boolean().default(false) }).parse(req.body ?? {});
    const c = await load(req.user!, String(req.params.id));
    const conversation = await prisma.conversation.update({
      where: { id: c.id },
      data: { status: close ? "CLOSED" : "ACTIVE", assignedToId: null, handoffReason: null, handedOffAt: null },
    });
    res.json({ conversation });
  })
);

/** Sends a WhatsApp, SMS or email to a lead from the CRM. */
conversationsRouter.post(
  "/whatsapp/send",
  ...reply,
  asyncHandler(async (req, res) => {
    const input = z
      .object({
        leadId: z.string().min(1),
        message: z.string().trim().max(2000).optional(),
        templateId: z.string().optional(),
        channel: z.enum(["WHATSAPP", "SMS", "EMAIL"]).default("WHATSAPP"),
      })
      .parse(req.body);
    const lead = await prisma.lead.findUnique({ where: { id: input.leadId } });
    if (!lead) throw new AppError(404, "LEAD_NOT_FOUND", "Lead not found.");
    await assertCanAccessLead(req.user!, lead);
    res.status(201).json(
      await sendToLead({ lead, channel: input.channel, body: input.message, templateId: input.templateId, actor: req.user!.name, sender: "HUMAN" })
    );
  })
);
