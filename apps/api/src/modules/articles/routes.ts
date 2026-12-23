import { Router } from "express";
import { prisma } from "@tara/db";
import { ARTICLE_STATUSES, articleSchema, PHOTO_TYPES, smallBase64, updateArticleSchema } from "@tara/shared";
import { z } from "zod";
import { storeUpload } from "../../lib/providers.js";
import { requireAuth } from "../../middleware/auth.js";
import { AppError, asyncHandler } from "../../middleware/error.js";
import { requirePermission } from "../access/permissions.js";

export const articlesRouter: Router = Router();
const manage = [requireAuth, requirePermission("articles.manage")];
const LIMIT = 12;
const paging = z.object({ page: z.coerce.number().int().min(1).max(10_000).default(1) });
const summary = { id: true, slug: true, title: true, excerpt: true, coverImageUrl: true, category: true, publishedAt: true } as const;
const notFound = () => new AppError(404, "ARTICLE_NOT_FOUND", "Article not found.");

const audit = (userId: string, action: string, id: string, detail: object) =>
  prisma.auditLog.create({ data: { userId, action, entityType: "ARTICLE", entityId: id, detailJson: JSON.stringify(detail) } });

async function freeSlug(title: string) {
  const base = title.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 100) || "article";
  for (let n = 1; ; n++) {
    const slug = n === 1 ? base : `${base}-${n}`;
    if (!(await prisma.article.findUnique({ where: { slug }, select: { id: true } }))) return slug;
  }
}

export async function listArticles(page: number) {
  const where = { status: "PUBLISHED" };
  const [items, total] = await Promise.all([
    prisma.article.findMany({ where, select: summary, orderBy: [{ publishedAt: "desc" }, { id: "asc" }], skip: (page - 1) * LIMIT, take: LIMIT }),
    prisma.article.count({ where }),
  ]);
  return { items, total, page, totalPages: Math.ceil(total / LIMIT) };
}

articlesRouter.get("/articles", asyncHandler(async (req, res) => {
  res.json(await listArticles(paging.parse(req.query).page));
}));

articlesRouter.get("/articles/:slug", asyncHandler(async (req, res) => {
  const article = await prisma.article.findFirst({ where: { slug: String(req.params.slug), status: "PUBLISHED" }, select: { ...summary, body: true, updatedAt: true } });
  if (!article) throw notFound();
  res.json({ article });
}));

articlesRouter.get("/manage/articles", ...manage, asyncHandler(async (req, res) => {
  const { page, status } = paging.extend({ status: z.enum(ARTICLE_STATUSES).optional() }).parse(req.query);
  const where = { status };
  const [items, total] = await Promise.all([
    prisma.article.findMany({
      where, orderBy: { updatedAt: "desc" }, skip: (page - 1) * LIMIT, take: LIMIT,
      select: { ...summary, status: true, updatedAt: true, author: { select: { name: true } } },
    }),
    prisma.article.count({ where }),
  ]);
  res.json({ items, total, page, totalPages: Math.ceil(total / LIMIT) });
}));

articlesRouter.get("/manage/articles/:id", ...manage, asyncHandler(async (req, res) => {
  const article = await prisma.article.findUnique({ where: { id: String(req.params.id) } });
  if (!article) throw notFound();
  res.json({ article });
}));

articlesRouter.post("/manage/articles", ...manage, asyncHandler(async (req, res) => {
  const input = articleSchema.parse(req.body);
  const article = await prisma.article.create({ data: { ...input, slug: await freeSlug(input.title), authorId: req.user!.id } });
  await audit(req.user!.id, "ARTICLE_CREATED", article.id, { title: article.title });
  res.status(201).json({ article });
}));

articlesRouter.patch("/manage/articles/:id", ...manage, asyncHandler(async (req, res) => {
  const id = String(req.params.id);
  const input = updateArticleSchema.parse(req.body);
  const existing = await prisma.article.findUnique({ where: { id } });
  if (!existing) throw notFound();
  const next = { ...existing, ...input };
  if (next.status === "PUBLISHED") {
    const fields = {
      ...(next.body.length < 50 ? { body: "Write the article first" } : {}),
      ...(next.excerpt.length < 10 ? { excerpt: "Write a one-sentence summary" } : {}),
    };
    if (Object.keys(fields).length) throw new AppError(409, "ARTICLE_NOT_READY", "This article is not ready to publish.", fields);
  }
  const article = await prisma.article.update({
    where: { id },
    data: { ...input, ...(input.status === "PUBLISHED" && !existing.publishedAt ? { publishedAt: new Date() } : {}) },
  });
  await audit(req.user!.id, "ARTICLE_UPDATED", id, { changed: Object.keys(input), ...(existing.status !== article.status ? { fromStatus: existing.status, toStatus: article.status } : {}) });
  res.json({ article });
}));

articlesRouter.post("/manage/articles/:id/media", ...manage, asyncHandler(async (req, res) => {
  const id = String(req.params.id);
  const input = z.object({ mimeType: z.enum(PHOTO_TYPES), base64Data: z.string().min(1).max(7_000_000), smallBase64 }).parse(req.body);
  if (!(await prisma.article.count({ where: { id } }))) throw notFound();
  const file = await storeUpload(input, "articles");
  const article = await prisma.article.update({ where: { id }, data: { coverImageUrl: file.url } });
  await audit(req.user!.id, "MEDIA_UPLOADED", id, { key: file.key });
  res.status(201).json({ article });
}));
