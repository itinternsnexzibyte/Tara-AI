import argon2 from "argon2";
import { Router } from "express";
import { z } from "zod";
import { createStorageAdapter } from "@tara/adapters";
import { prisma } from "@tara/db";
import { ROLES } from "@tara/shared";
import { env } from "../../config.js";
import { requireAuth, requireRoles } from "../../middleware/auth.js";
import { AppError, asyncHandler } from "../../middleware/error.js";

const createUserSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  phone: z.string().trim().max(20).optional(),
  role: z.enum(ROLES),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

const updateUserSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  role: z.enum(ROLES).optional(),
  active: z.boolean().optional(),
});

const uploadMediaSchema = z.object({
  mimeType: z.string().min(3),
  base64Data: z.string().min(10),
  folder: z.enum(["projects", "brochures"]).default("brochures"),
});

export const usersAndMediaRouter: Router = Router();

// Admin User Management
usersAndMediaRouter.get(
  "/users",
  requireAuth,
  requireRoles("ADMIN", "MANAGER"),
  asyncHandler(async (_req, res) => {
    const items = await prisma.user.findMany({
      select: {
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
    res.json({ items });
  })
);

usersAndMediaRouter.post(
  "/users",
  requireAuth,
  requireRoles("ADMIN"),
  asyncHandler(async (req, res) => {
    const input = createUserSchema.parse(req.body);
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
  requireRoles("ADMIN"),
  asyncHandler(async (req, res) => {
    const input = updateUserSchema.parse(req.body);
    const id = String(req.params.id);
    if (id === req.user!.id && input.active === false) {
      throw new AppError(400, "CANNOT_DEACTIVATE_SELF", "You cannot deactivate your own account.");
    }
    const user = await prisma.user.update({
      where: { id },
      data: {
        ...(input.name ? { name: input.name } : {}),
        ...(input.role ? { role: input.role } : {}),
        ...(input.active !== undefined ? { active: input.active } : {}),
      },
      select: { id: true, name: true, email: true, role: true, active: true },
    });

    await prisma.auditLog.create({
      data: {
        userId: req.user!.id,
        action: "USER_UPDATED",
        entityType: "USER",
        entityId: user.id,
        detailJson: JSON.stringify(input),
      },
    });
    res.json({ user });
  })
);

// Live CRM Notifications (Hot leads, pending follow-ups, recent site visits)
usersAndMediaRouter.get(
  "/notifications",
  requireAuth,
  asyncHandler(async (req, res) => {
    const isExec = req.user!.role === "EXECUTIVE";
    const [hotLeads, dueFollowUps, upcomingVisits] = await Promise.all([
      prisma.lead.findMany({
        where: {
          score: { gte: 70 },
          optedOut: false,
          stage: { notIn: ["CONVERTED", "LOST"] },
          ...(isExec ? { ownerId: req.user!.id } : {}),
        },
        select: { id: true, name: true, score: true, configuration: true, createdAt: true },
        orderBy: { createdAt: "desc" },
        take: 5,
      }),
      prisma.followUp.findMany({
        where: {
          status: "PENDING",
          ...(isExec ? { ownerId: req.user!.id } : {}),
        },
        include: { lead: { select: { id: true, name: true } } },
        orderBy: { dueAt: "asc" },
        take: 5,
      }),
      prisma.siteVisit.findMany({
        where: {
          status: { in: ["REQUESTED", "SCHEDULED"] },
          ...(isExec ? { ownerId: req.user!.id } : {}),
        },
        include: {
          lead: { select: { id: true, name: true } },
          project: { select: { name: true } },
        },
        orderBy: { slotAt: "asc" },
        take: 5,
      }),
    ]);

    const items = [
      ...hotLeads.map((l) => ({
        id: `hot-${l.id}`,
        type: "HOT_LEAD",
        title: `Hot lead: ${l.name} (${l.score})`,
        subtitle: l.configuration || "Property enquiry",
        href: `/crm/leads/${l.id}`,
        createdAt: l.createdAt,
      })),
      ...dueFollowUps.map((f) => ({
        id: `fu-${f.id}`,
        type: "FOLLOW_UP",
        title: f.title,
        subtitle: `Due ${new Date(f.dueAt).toLocaleString("en-IN")}`,
        href: `/crm/leads/${f.lead.id}`,
        createdAt: f.dueAt,
      })),
      ...upcomingVisits.map((v) => ({
        id: `sv-${v.id}`,
        type: "SITE_VISIT",
        title: `Site visit: ${v.lead.name} — ${v.project.name}`,
        subtitle: new Date(v.slotAt).toLocaleString("en-IN"),
        href: `/crm/site-visits`,
        createdAt: v.slotAt,
      })),
    ];

    res.json({ count: items.length, items });
  })
);

// Validated Media / Brochure Upload (S3-compatible or safe local dev storage)
usersAndMediaRouter.post(
  "/projects/:id/media",
  requireAuth,
  requireRoles("ADMIN", "MANAGER"),
  asyncHandler(async (req, res) => {
    const projectId = String(req.params.id);
    const input = uploadMediaSchema.parse(req.body);
    const buffer = Buffer.from(input.base64Data, "base64");

    const storage = createStorageAdapter({
      endpoint: env.S3_ENDPOINT,
      bucket: env.S3_BUCKET,
      accessKey: env.S3_ACCESS_KEY,
      secretKey: env.S3_SECRET_KEY,
    });

    let uploaded;
    try {
      uploaded = await storage.uploadBuffer({
        buffer,
        mimeType: input.mimeType,
        folder: input.folder,
      });
    } catch (err) {
      throw new AppError(400, "INVALID_UPLOAD", err instanceof Error ? err.message : "Upload failed");
    }

    if (input.folder === "brochures") {
      await prisma.project.update({
        where: { id: projectId },
        data: { brochureUrl: uploaded.url },
      });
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
    const baseUrl = env.CORS_ORIGIN.split(",")[0]?.trim() || "http://localhost:5173";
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
