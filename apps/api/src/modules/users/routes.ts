import argon2 from "argon2";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "@tara/db";
import { getTemperatureThresholds, ROLES, type Role } from "@tara/shared";
import { getStorage, publicWebUrl } from "../../lib/providers.js";
import { requireAuth, type AuthUser } from "../../middleware/auth.js";
import { AppError, asyncHandler } from "../../middleware/error.js";
import { requirePermission } from "../access/permissions.js";
import { buildLeadAccessWhere, buildOwnerAccessWhere } from "../access/scope.js";
import { revokeAllSessions, setPassword } from "../auth/service.js";
import { PLACE, placeName } from "../operations/place.js";

const profileFields = {
  managerId: z.string().nullable().optional(),
  serviceAreas: z.array(z.string().trim().min(2).max(80)).max(30).optional(),
  projectIds: z.array(z.string()).max(100).optional(),
  monthlyVisitTarget: z.number().int().min(0).max(1000).nullable().optional(),
  monthlySalesTarget: z.number().int().min(0).max(1000).nullable().optional(),
};

const createUserSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  phone: z.string().trim().max(20).optional(),
  role: z.enum(ROLES),
  password: z.string().min(8, "Password must be at least 8 characters").max(200),
  ...profileFields,
});

const updateUserSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(20).nullable().optional(),
  role: z.enum(ROLES).optional(),
  active: z.boolean().optional(),
  newPassword: z.string().min(8, "Password must be at least 8 characters").max(200).optional(),
  ...profileFields,
});

const profileData = (i: { managerId?: string | null; serviceAreas?: string[]; projectIds?: string[]; monthlyVisitTarget?: number | null; monthlySalesTarget?: number | null }) => ({
  managerId: i.managerId === undefined ? undefined : i.managerId || null,
  serviceAreasJson: i.serviceAreas ? JSON.stringify(i.serviceAreas) : undefined,
  projectIdsJson: i.projectIds ? JSON.stringify(i.projectIds) : undefined,
  monthlyVisitTarget: i.monthlyVisitTarget,
  monthlySalesTarget: i.monthlySalesTarget,
});

/** Only a super admin may create, change or remove another super admin (unless there is none yet). */
async function assertMayManage(actor: AuthUser, current: string | null, next?: Role) {
  if (actor.role === "SUPER_ADMIN" || (current !== "SUPER_ADMIN" && next !== "SUPER_ADMIN")) return;
  if (current !== "SUPER_ADMIN" && (await prisma.user.count({ where: { role: "SUPER_ADMIN", active: true } })) === 0) return;
  throw new AppError(403, "SUPER_ADMIN_ONLY", "Only a super admin can manage super admin accounts.");
}

const uploadMediaSchema = z.object({
  mimeType: z.string().min(3),
  base64Data: z.string().min(10),
  folder: z.enum(["projects", "brochures", "floorPlans"]).default("brochures"),
});

export const usersAndMediaRouter: Router = Router();

// Admin User Management
usersAndMediaRouter.get(
  "/users",
  requireAuth,
  requirePermission("users.view"),
  asyncHandler(async (_req, res) => {
    const registered = new Set(
      (await prisma.auditLog.findMany({ where: { action: "AUTH_REGISTER" }, select: { entityId: true } })).map((a) => a.entityId)
    );
    const rows = await prisma.user.findMany({
      select: {
        managerId: true,
        serviceAreasJson: true,
        projectIdsJson: true,
        monthlyVisitTarget: true,
        monthlySalesTarget: true,
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        active: true,
        createdAt: true,
        _count: { select: { ownedLeads: true, siteVisits: true } },
      },
      orderBy: { createdAt: "asc" },
    });
    res.json({
      items: rows.map(({ serviceAreasJson, projectIdsJson, ...u }) => ({
        ...u,
        serviceAreas: JSON.parse(serviceAreasJson || "[]") as string[],
        projectIds: JSON.parse(projectIdsJson || "[]") as string[],
        // Staff accounts that were opened through public sign-up deserve a second look
        selfRegistered: registered.has(u.id),
      })),
    });
  })
);

usersAndMediaRouter.post(
  "/users",
  requireAuth,
  requirePermission("users.manage"),
  asyncHandler(async (req, res) => {
    const input = createUserSchema.parse(req.body);
    await assertMayManage(req.user!, null, input.role);
    const email = input.email.toLowerCase();
    const exists = await prisma.user.findUnique({ where: { email } });
    if (exists) {
      throw new AppError(409, "EMAIL_EXISTS", "A user with this email already exists.", {
        email: "Email is already registered",
      });
    }
    const passwordHash = await argon2.hash(input.password);
    const user = await prisma.user.create({
      data: {
        name: input.name,
        email,
        phone: input.phone || null,
        role: input.role,
        passwordHash,
        ...profileData(input),
      },
      select: { id: true, name: true, email: true, role: true, active: true, createdAt: true },
    });

    await prisma.auditLog.create({
      data: {
        userId: req.user!.id,
        action: "USER_CREATED",
        entityType: "USER",
        entityId: user.id,
        detailJson: JSON.stringify({ email: user.email, role: user.role }),
      },
    });
    res.status(201).json({ user });
  })
);

usersAndMediaRouter.patch(
  "/users/:id",
  requireAuth,
  requirePermission("users.manage"),
  asyncHandler(async (req, res) => {
    const input = updateUserSchema.parse(req.body);
    const id = String(req.params.id);
    if (id === req.user!.id && input.active === false) {
      throw new AppError(400, "CANNOT_DEACTIVATE_SELF", "You cannot deactivate your own account.");
    }
    const before = await prisma.user.findUnique({ where: { id } });
    if (!before) throw new AppError(404, "NOT_FOUND", "User not found.");
    if (id === req.user!.id && input.role && input.role !== before.role) {
      throw new AppError(400, "CANNOT_CHANGE_OWN_ROLE", "You cannot change your own role.");
    }
    await assertMayManage(req.user!, before.role, input.role);
    const user = await prisma.user.update({
      where: { id },
      data: {
        ...(input.name ? { name: input.name } : {}),
        ...(input.role ? { role: input.role } : {}),
        ...(input.active !== undefined ? { active: input.active } : {}),
        phone: input.phone === undefined ? undefined : input.phone || null,
        ...profileData(input),
      },
      select: { id: true, name: true, email: true, role: true, active: true },
    });
    if (input.newPassword) await setPassword(id, input.newPassword);
    else if (user.role !== before.role || user.active !== before.active) await revokeAllSessions(id);

    await prisma.auditLog.create({
      data: {
        userId: req.user!.id,
        action: "USER_UPDATED",
        entityType: "USER",
        entityId: user.id,
        detailJson: JSON.stringify({ fields: Object.keys(input), role: input.role, active: input.active }),
      },
    });
    res.json({ user });
  })
);

// Saved notifications, plus what is waiting right now
usersAndMediaRouter.get(
  "/notifications",
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = req.user!;
    const [saved, unread, hotLeads, visits] = await Promise.all([
      prisma.notification.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 30 }),
      prisma.notification.count({ where: { userId: user.id, readAt: null } }),
      prisma.lead.findMany({
        where: {
          AND: [
            await buildLeadAccessWhere(user),
            { score: { gte: getTemperatureThresholds().hot }, optedOut: false, stage: { notIn: ["CONVERTED", "LOST"] } },
          ],
        },
        select: { id: true, name: true, score: true, configuration: true, createdAt: true },
        orderBy: { createdAt: "desc" },
        take: 5,
      }),
      prisma.siteVisit.findMany({
        where: {
          AND: [
            await buildOwnerAccessWhere(user),
            { status: { in: ["REQUESTED", "SCHEDULED", "CONFIRMED", "RESCHEDULED"] }, slotAt: { gte: new Date() } },
          ],
        },
        include: { lead: { select: { name: true } }, ...PLACE },
        orderBy: { slotAt: "asc" },
        take: 5,
      }),
    ]);
    res.json({
      count: unread,
      items: [
        ...saved.map((n) => ({ id: n.id, type: "NOTICE", title: n.title, subtitle: n.body, href: n.linkUrl ?? "/crm", createdAt: n.createdAt, read: n.readAt !== null })),
        ...visits.map((v) => ({
          id: `sv-${v.id}`,
          type: "SITE_VISIT",
          title: `Site visit: ${v.lead.name} — ${placeName(v)}`,
          subtitle: v.slotAt.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }),
          href: "/crm/site-visits",
          createdAt: v.slotAt,
          read: true,
        })),
        ...hotLeads.map((l) => ({
          id: `hot-${l.id}`,
          type: "HOT_LEAD",
          title: `Hot lead: ${l.name} (${l.score})`,
          subtitle: l.configuration || "Property enquiry",
          href: `/crm/leads/${l.id}`,
          createdAt: l.createdAt,
          read: true,
        })),
      ],
    });
  })
);

usersAndMediaRouter.post(
  "/notifications/read-all",
  requireAuth,
  asyncHandler(async (req, res) => {
    await prisma.notification.updateMany({ where: { userId: req.user!.id, readAt: null }, data: { readAt: new Date() } });
    res.json({ ok: true });
  })
);

// Validated Media / Brochure Upload (S3-compatible or safe local dev storage)
usersAndMediaRouter.post(
  "/projects/:id/media",
  requireAuth,
  requirePermission("projects.manage"),
  asyncHandler(async (req, res) => {
    const projectId = String(req.params.id);
    const input = uploadMediaSchema.parse(req.body);
    const buffer = Buffer.from(input.base64Data, "base64");
    const project = await prisma.project.findUnique({ where: { id: projectId } });
    if (!project) throw new AppError(404, "PROJECT_NOT_FOUND", "Project not found.");
    if (input.folder === "projects" && !input.mimeType.startsWith("image/")) {
      throw new AppError(400, "INVALID_UPLOAD", "Choose a JPEG, PNG or WebP image.");
    }
    if (input.folder === "brochures" && input.mimeType !== "application/pdf") {
      throw new AppError(400, "INVALID_UPLOAD", "The brochure must be a PDF.");
    }

    let uploaded;
    try {
      uploaded = await getStorage().uploadBuffer({
        buffer,
        mimeType: input.mimeType,
        folder: input.folder === "brochures" ? "brochures" : "projects",
      });
    } catch (err) {
      throw new AppError(400, "INVALID_UPLOAD", err instanceof Error ? err.message : "Upload failed");
    }

    if (input.folder === "brochures") {
      await prisma.project.update({
        where: { id: projectId },
        data: { brochureUrl: uploaded.url },
      });
    } else {
      const column = input.folder === "projects" ? "imagesJson" : "floorPlansJson";
      const urls = JSON.parse(project[column] || "[]") as string[];
      await prisma.project.update({ where: { id: projectId }, data: { [column]: JSON.stringify([...urls, uploaded.url]) } });
    }

    await prisma.auditLog.create({
      data: {
        userId: req.user!.id,
        action: "MEDIA_UPLOADED",
        entityType: "PROJECT",
        entityId: projectId,
        detailJson: JSON.stringify({ key: uploaded.key, mimeType: uploaded.mimeType }),
      },
    });

    res.status(201).json({ media: uploaded });
  })
);

// Dynamic XML Sitemap for SEO
usersAndMediaRouter.get(
  "/sitemap.xml",
  asyncHandler(async (_req, res) => {
    const baseUrl = publicWebUrl();
    const projects = await prisma.project.findMany({
      where: { status: { not: "ARCHIVED" } },
      select: { slug: true, updatedAt: true },
    });

    const staticUrls = ["/", "/projects", "/about", "/contact"];
    const urls = [
      ...staticUrls.map((p) => `<url><loc>${baseUrl}${p}</loc></url>`),
      ...projects.map(
        (p) =>
          `<url><loc>${baseUrl}/projects/${p.slug}</loc><lastmod>${p.updatedAt.toISOString()}</lastmod></url>`
      ),
    ];

    res.type("application/xml").send(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>`
    );
  })
);
