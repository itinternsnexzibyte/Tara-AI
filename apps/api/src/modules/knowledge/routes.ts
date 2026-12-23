import { Router } from "express";
import { z } from "zod";
import { prisma, type KnowledgeChunk } from "@tara/db";
import { createKnowledgeChunkSchema, KNOWLEDGE_CATEGORIES, updateKnowledgeChunkSchema } from "@tara/shared";
import { getLlm, getStorage } from "../../lib/providers.js";
import { readDocxText } from "../../lib/office.js";
import type { AuthUser } from "../../middleware/auth.js";
import { requireAuth } from "../../middleware/auth.js";
import { AppError, asyncHandler } from "../../middleware/error.js";
import { requirePermission } from "../access/permissions.js";

export const knowledgeRouter = Router();
const manage = [requireAuth, requirePermission("knowledge.manage")];
const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

/** Semantic search is optional; keyword search keeps working when the provider fails. */
async function embed(c: { title: string; category: string; text: string }): Promise<string | null> {
  const llm = getLlm();
  if (!llm.isConfigured()) return null;
  const vector = await llm.embed(`${c.title}\n${c.category}\n${c.text}`).catch(() => null);
  return vector ? JSON.stringify(vector) : null;
}

async function record(user: AuthUser, c: KnowledgeChunk, action: string) {
  await prisma.knowledgeVersion.create({
    data: { chunkId: c.id, version: c.version, title: c.title, category: c.category, text: c.text, sourceRef: c.sourceRef, action, actorUserId: user.id },
  });
  await prisma.auditLog.create({
    data: { userId: user.id, action: `KNOWLEDGE_${action}`, entityType: "KNOWLEDGE_CHUNK", entityId: c.id, detailJson: JSON.stringify({ version: c.version }) },
  });
}

async function find(id: string) {
  const chunk = await prisma.knowledgeChunk.findUnique({ where: { id } });
  if (!chunk) throw new AppError(404, "NOT_FOUND", "Knowledge entry not found.");
  return chunk;
}

knowledgeRouter.get("/knowledge", requireAuth, requirePermission("knowledge.view"), asyncHandler(async (req, res) => {
  const projectId = req.query.projectId as string | undefined;
  const items = await prisma.knowledgeChunk.findMany({
    where: projectId === "COMPANY" ? { projectId: null } : projectId && projectId !== "ALL" ? { projectId } : {},
    omit: { embeddingJson: true },
    include: { project: { select: { id: true, name: true } } },
    orderBy: [{ approved: "asc" }, { updatedAt: "desc" }],
  });
  res.json({ items });
}));

knowledgeRouter.post("/knowledge", ...manage, asyncHandler(async (req, res) => {
  const input = createKnowledgeChunkSchema.parse(req.body);
  const chunk = await prisma.knowledgeChunk.create({
    data: { ...input, projectId: input.projectId || null, embeddingJson: await embed(input), approved: false, version: 1, updatedById: req.user!.id },
  });
  await record(req.user!, chunk, "CREATED");
  res.status(201).json({ chunk });
}));

knowledgeRouter.patch("/knowledge/:id", ...manage, asyncHandler(async (req, res) => {
  const parsed = updateKnowledgeChunkSchema.parse(req.body);
  const input = Object.fromEntries(Object.entries(parsed).filter(([k]) => k in req.body)) as typeof parsed;
  const before = await find(String(req.params.id));
  const next = { title: input.title ?? before.title, category: input.category ?? before.category, text: input.text ?? before.text };
  const chunk = await prisma.knowledgeChunk.update({
    where: { id: before.id },
    // Edited text is unapproved until someone checks it, so Tara never quotes unreviewed changes
    data: { ...input, embeddingJson: await embed(next), approved: false, lastVerifiedAt: null, version: { increment: 1 }, updatedById: req.user!.id },
  });
  await record(req.user!, chunk, "EDITED");
  res.json({ chunk });
}));

knowledgeRouter.patch("/knowledge/:id/approve", requireAuth, requirePermission("knowledge.approve"), asyncHandler(async (req, res) => {
  const approved = Boolean(req.body?.approved ?? true);
  const { id } = await find(String(req.params.id));
  const chunk = await prisma.knowledgeChunk.update({ where: { id }, data: { approved, lastVerifiedAt: approved ? new Date() : null } });
  await record(req.user!, chunk, approved ? "APPROVED" : "REVOKED");
  res.json({ chunk });
}));

knowledgeRouter.get("/knowledge/:id/versions", requireAuth, requirePermission("knowledge.view"), asyncHandler(async (req, res) => {
  const items = await prisma.knowledgeVersion.findMany({ where: { chunkId: String(req.params.id) }, orderBy: { createdAt: "desc" }, take: 100 });
  const users = await prisma.user.findMany({ where: { id: { in: items.map((i) => i.actorUserId ?? "") } }, select: { id: true, name: true } });
  res.json({ items: items.map((i) => ({ ...i, actor: users.find((u) => u.id === i.actorUserId)?.name ?? null })) });
}));

knowledgeRouter.post("/knowledge/:id/restore", ...manage, asyncHandler(async (req, res) => {
  const { versionId } = z.object({ versionId: z.string().min(1) }).parse(req.body);
  const before = await find(String(req.params.id));
  const old = await prisma.knowledgeVersion.findUnique({ where: { id: versionId } });
  if (!old || old.chunkId !== before.id) throw new AppError(404, "NOT_FOUND", "That version was not found.");
  const content = { title: old.title, category: old.category, text: old.text };
  const chunk = await prisma.knowledgeChunk.update({
    where: { id: before.id },
    data: { ...content, sourceRef: old.sourceRef, embeddingJson: await embed(content), approved: false, lastVerifiedAt: null, version: { increment: 1 }, updatedById: req.user!.id },
  });
  await record(req.user!, chunk, "RESTORED");
  res.json({ chunk });
}));

knowledgeRouter.delete("/knowledge/:id", requireAuth, requirePermission("knowledge.approve"), asyncHandler(async (req, res) => {
  const chunk = await find(String(req.params.id));
  if (chunk.approved) throw new AppError(409, "STILL_APPROVED", "Withdraw approval before deleting this entry.");
  await record(req.user!, chunk, "DELETED");
  await prisma.knowledgeChunk.delete({ where: { id: chunk.id } });
  res.json({ deleted: true });
}));

/* ---------------- Documents ---------------- */

/** Splits text on paragraph boundaries into entries small enough to review and quote. */
export function splitIntoEntries(text: string, max = 1500): string[] {
  const out: string[] = [];
  let current = "";
  for (const p of text.split(/\n+/).map((x) => x.trim()).filter(Boolean)) {
    for (const piece of p.length > max ? (p.match(new RegExp(`[\\s\\S]{1,${max}}(?:\\s|$)`, "g")) ?? [p]) : [p]) {
      if (current && current.length + piece.length > max) {
        out.push(current);
        current = "";
      }
      current = current ? `${current}\n${piece.trim()}` : piece.trim();
    }
  }
  if (current) out.push(current);
  return out.filter((e) => e.length >= 10);
}

knowledgeRouter.get("/knowledge-documents", requireAuth, requirePermission("knowledge.view"), asyncHandler(async (_req, res) => {
  res.json({ items: await prisma.knowledgeDocument.findMany({ orderBy: { createdAt: "desc" }, take: 100 }) });
}));

knowledgeRouter.post("/knowledge-documents", ...manage, asyncHandler(async (req, res) => {
  const input = z
    .object({
      title: z.string().trim().min(2).max(140),
      filename: z.string().trim().min(3).max(200),
      mimeType: z.string(),
      base64Data: z.string().min(10),
      projectId: z.string().nullable().optional(),
      category: z.enum(KNOWLEDGE_CATEGORIES).default("FAQ"),
      language: z.enum(["en", "te"]).default("en"),
    })
    .parse(req.body);
  const buffer = Buffer.from(input.base64Data, "base64");
  const ext = input.filename.split(".").pop()!.toLowerCase();
  // Browsers often send no type for .md files
  const mimeType = ({ pdf: "application/pdf", docx: DOCX, txt: "text/plain", md: "text/markdown" } as Record<string, string>)[ext] ?? input.mimeType;
  if (mimeType.startsWith("image/")) throw new AppError(400, "INVALID_UPLOAD", "Upload a PDF, Word (.docx) or text file.");

  let entries: string[] = [];
  let url: string;
  try {
    const storage = getStorage();
    storage.validateFile(mimeType, buffer.length, buffer);
    if (mimeType === DOCX) entries = splitIntoEntries(readDocxText(buffer));
    else if (mimeType.startsWith("text/")) entries = splitIntoEntries(buffer.toString("utf8"));
    url = (await storage.uploadBuffer({ buffer, mimeType, folder: "knowledge" })).url;
  } catch (err) {
    throw new AppError(400, "INVALID_UPLOAD", err instanceof Error ? err.message : "Upload failed");
  }
  if (entries.length > 100) throw new AppError(400, "TOO_LONG", "This document is very long. Split it into smaller files.");
  const document = await prisma.knowledgeDocument.create({
    data: {
      projectId: input.projectId || null,
      title: input.title,
      filename: input.filename,
      mimeType,
      sizeBytes: buffer.length,
      url,
      entriesCount: entries.length,
      note: mimeType === "application/pdf" ? "PDF text is not read automatically. Add the key facts as entries." : null,
      uploadedById: req.user!.id,
    },
  });
  for (const [i, text] of entries.entries()) {
    const base = { title: entries.length > 1 ? `${input.title} (${i + 1})` : input.title, category: input.category, text };
    const chunk = await prisma.knowledgeChunk.create({
      data: {
        ...base,
        projectId: input.projectId || null,
        sourceRef: input.filename,
        language: input.language,
        documentId: document.id,
        embeddingJson: await embed(base),
        approved: false,
        updatedById: req.user!.id,
      },
    });
    await record(req.user!, chunk, "CREATED");
  }
  res.status(201).json({ document });
}));
