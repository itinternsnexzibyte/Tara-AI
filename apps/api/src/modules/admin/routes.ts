import { Router } from "express";
import { z } from "zod";
import { prisma } from "@tara/db";
import {
  ADMIN_ROLES,
  DEFAULT_ROLE_PERMISSIONS,
  isStaffRole,
  LOCKED_ROLES,
  MANAGER_ROLES,
  PERMISSION_KEYS,
  PERMISSIONS,
  ROLE_LABELS,
  ROLES,
  SETTING_KEYS,
  type Permission,
  type Role,
  type SettingKey,
} from "@tara/shared";
import { requireAuth } from "../../middleware/auth.js";
import { AppError, asyncHandler } from "../../middleware/error.js";
import { clearPermissionCache, getRolePermissions, requirePermission } from "../access/permissions.js";
import { runAutomationTick } from "../automation/service.js";
import { getAllSettings, getSetting, saveSetting } from "../settings/service.js";
import { eraseLead, exportLeadData } from "./privacy.js";

export const adminRouter = Router();

/* ---------------- Roles ---------------- */

adminRouter.get("/roles", requireAuth, asyncHandler(async (_req, res) => {
  const items = await Promise.all(
    ROLES.filter(isStaffRole).map(async (code) => ({
      code,
      label: ROLE_LABELS[code],
      scope: ADMIN_ROLES.includes(code) ? "ALL_RECORDS" : MANAGER_ROLES.includes(code) ? "TEAM_AND_UNASSIGNED" : "ASSIGNED_ONLY",
      locked: LOCKED_ROLES.includes(code),
      permissions: await getRolePermissions(code),
    }))
  );
  res.json({ items, permissions: PERMISSION_KEYS.map((key) => ({ key, label: PERMISSIONS[key] })) });
}));

adminRouter.put("/roles/:role/permissions", requireAuth, requirePermission("roles.manage"), asyncHandler(async (req, res) => {
  const role = z.enum(ROLES).parse(req.params.role) as Role;
  if (LOCKED_ROLES.includes(role) || !isStaffRole(role)) throw new AppError(400, "ROLE_LOCKED", "This role's permissions cannot be changed.");
  const { permissions } = z.object({ permissions: z.array(z.enum(PERMISSION_KEYS as [Permission, ...Permission[]])) }).parse(req.body);
  const defaults = DEFAULT_ROLE_PERMISSIONS[role];
  // Store only the differences, so new permissions added later still get their default
  const overrides = PERMISSION_KEYS.filter((p) => permissions.includes(p) !== defaults.includes(p)).map((permission) => ({
    role,
    permission,
    allowed: permissions.includes(permission),
  }));
  await prisma.$transaction([
    prisma.rolePermission.deleteMany({ where: { role } }),
    prisma.rolePermission.createMany({ data: overrides }),
    prisma.auditLog.create({
      data: { userId: req.user!.id, action: "ROLE_PERMISSIONS_UPDATED", entityType: "ROLE", entityId: role, detailJson: JSON.stringify({ overrides }) },
    }),
  ]);
  clearPermissionCache();
  res.json({ role, permissions: await getRolePermissions(role) });
}));

/* ---------------- Settings and automation ---------------- */

adminRouter.get("/settings", requireAuth, requirePermission("settings.manage"), asyncHandler(async (_req, res) => {
  res.json({ settings: await getAllSettings() });
}));

adminRouter.put("/settings/:key", requireAuth, requirePermission("settings.manage"), asyncHandler(async (req, res) => {
  const key = z.enum(SETTING_KEYS as [SettingKey, ...SettingKey[]]).parse(req.params.key);
  res.json({ key, value: await saveSetting(key, req.body, req.user!.id) });
}));

adminRouter.post("/automation/run", requireAuth, requirePermission("settings.manage"), asyncHandler(async (req, res) => {
  const result = await runAutomationTick();
  if (!result) throw new AppError(409, "ALREADY_RUNNING", "Automation is already running. Try again in a minute.");
  await prisma.auditLog.create({ data: { userId: req.user!.id, action: "AUTOMATION_RUN", entityType: "SETTING", detailJson: JSON.stringify(result) } });
  res.json({ result });
}));

/* ---------------- Audit log ---------------- */

adminRouter.get("/audit-logs", requireAuth, requirePermission("audit.view"), asyncHandler(async (req, res) => {
  const q = z
    .object({ page: z.coerce.number().int().min(1).default(1), action: z.string().max(60).optional(), userId: z.string().optional(), entityType: z.string().max(40).optional() })
    .parse(req.query);
  const where = {
    ...(q.action ? { action: { contains: q.action.toUpperCase() } } : {}),
    ...(q.userId ? { userId: q.userId } : {}),
    ...(q.entityType ? { entityType: q.entityType } : {}),
  };
  const limit = 50;
  const [items, total] = await Promise.all([
    prisma.auditLog.findMany({ where, include: { user: { select: { id: true, name: true, role: true } } }, orderBy: { createdAt: "desc" }, skip: (q.page - 1) * limit, take: limit }),
    prisma.auditLog.count({ where }),
  ]);
  res.json({ items, pagination: { page: q.page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) } });
}));

/* ---------------- Customer data requests ---------------- */

const privacy = [requireAuth, requirePermission("privacy.manage")];

adminRouter.get("/privacy/leads/:id/export", ...privacy, asyncHandler(async (req, res) => {
  const data = await exportLeadData(String(req.params.id));
  await prisma.auditLog.create({ data: { userId: req.user!.id, action: "CUSTOMER_DATA_EXPORTED", entityType: "LEAD", entityId: String(req.params.id) } });
  res.attachment(`customer-data-${String(req.params.id)}.json`).json(data);
}));

adminRouter.post("/privacy/leads/:id/erase", ...privacy, asyncHandler(async (req, res) => {
  z.object({ confirm: z.literal("ERASE", { errorMap: () => ({ message: "Type ERASE to confirm" }) }) }).parse(req.body);
  res.json(await eraseLead(String(req.params.id), req.user!.id));
}));

const lostBefore = async () => {
  const { lostLeadMonths } = await getSetting("retention");
  const cutoff = new Date();
  cutoff.setMonth(cutoff.getMonth() - lostLeadMonths);
  return { lostLeadMonths, where: { stage: "LOST", updatedAt: { lt: cutoff } } };
};

adminRouter.get("/privacy/retention", ...privacy, asyncHandler(async (_req, res) => {
  const { lostLeadMonths, where } = await lostBefore();
  res.json({ lostLeadMonths, due: await prisma.lead.count({ where }) });
}));

adminRouter.post("/privacy/retention/run", ...privacy, asyncHandler(async (req, res) => {
  z.object({ confirm: z.literal("ERASE", { errorMap: () => ({ message: "Type ERASE to confirm" }) }) }).parse(req.body);
  const { where } = await lostBefore();
  const leads = await prisma.lead.findMany({ where, select: { id: true }, take: 500 });
  for (const l of leads) await eraseLead(l.id, req.user!.id);
  res.json({ erased: leads.length, remaining: await prisma.lead.count({ where }) });
}));
