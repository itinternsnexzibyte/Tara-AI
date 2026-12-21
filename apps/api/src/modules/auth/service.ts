import crypto from "node:crypto";
import argon2 from "argon2";
import jwt from "jsonwebtoken";
import { prisma } from "@tara/db";
import type { Role } from "@tara/shared";
import { env } from "../../config.js";
import { AppError } from "../../middleware/error.js";

const ACCESS_TTL = "15m";
const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function hashToken(raw: string): string {
  return crypto.createHash("sha256").update(raw).digest("hex");
}

function signAccessToken(user: { id: string; email: string; name: string; role: string }): string {
  return jwt.sign(
    { id: user.id, email: user.email, name: user.name, role: user.role as Role },
    env.JWT_ACCESS_SECRET,
    { expiresIn: ACCESS_TTL }
  );
}

export async function registerUser(input: {
  name: string;
  email: string;
  phone?: string;
  password: string;
  role?: Role;
}) {
  const email = input.email.toLowerCase().trim();
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new AppError(409, "EMAIL_EXISTS", "An account with this email already exists.", {
      email: "Email is already registered",
    });
  }

  const passwordHash = await argon2.hash(input.password);
  const role: Role = input.role ?? "EXECUTIVE";
  const user = await prisma.user.create({
    data: {
      name: input.name.trim(),
      email,
      phone: input.phone?.trim() || null,
      passwordHash,
      role,
    },
  });

  const rawRefresh = crypto.randomBytes(40).toString("hex");
  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(rawRefresh),
      expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
    },
  });

  await prisma.auditLog.create({
    data: {
      userId: user.id,
      action: "AUTH_REGISTER",
      entityType: "USER",
      entityId: user.id,
      detailJson: JSON.stringify({ email: user.email, role: user.role }),
    },
  });

  return {
    accessToken: signAccessToken(user),
    refreshToken: rawRefresh,
    user: { id: user.id, email: user.email, name: user.name, role: user.role as Role },
  };
}

export async function loginWithPassword(email: string, password: string) {
  const user = await prisma.user.findUnique({ where: { email: email.toLowerCase().trim() } });
  if (!user || !user.active) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password.");
  }
  const valid = await argon2.verify(user.passwordHash, password);
  if (!valid) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password.");
  }

  const rawRefresh = crypto.randomBytes(40).toString("hex");
  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(rawRefresh),
      expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
    },
  });

  await prisma.auditLog.create({
    data: {
      userId: user.id,
      action: "AUTH_LOGIN",
      entityType: "USER",
      entityId: user.id,
      detailJson: JSON.stringify({ email: user.email }),
    },
  });

  return {
    accessToken: signAccessToken(user),
    refreshToken: rawRefresh,
    user: { id: user.id, email: user.email, name: user.name, role: user.role as Role },
  };
}

export async function rotateRefreshToken(rawRefresh: string) {
  const existing = await prisma.refreshToken.findUnique({
    where: { tokenHash: hashToken(rawRefresh) },
    include: { user: true },
  });

  if (!existing || existing.revokedAt || existing.expiresAt < new Date() || !existing.user.active) {
    throw new AppError(401, "REFRESH_INVALID", "Session expired. Please sign in again.");
  }

  const nextRaw = crypto.randomBytes(40).toString("hex");
  await prisma.$transaction([
    prisma.refreshToken.update({
      where: { id: existing.id },
      data: { revokedAt: new Date() },
    }),
    prisma.refreshToken.create({
      data: {
        userId: existing.userId,
        tokenHash: hashToken(nextRaw),
        expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
      },
    }),
  ]);

  return {
    accessToken: signAccessToken(existing.user),
    refreshToken: nextRaw,
    user: {
      id: existing.user.id,
      email: existing.user.email,
      name: existing.user.name,
      role: existing.user.role as Role,
    },
  };
}

export async function revokeRefreshToken(rawRefresh: string | undefined) {
  if (!rawRefresh) return;
  await prisma.refreshToken.updateMany({
    where: { tokenHash: hashToken(rawRefresh), revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function listTeamUsers() {
  return prisma.user.findMany({
    where: { active: true },
    select: { id: true, name: true, email: true, role: true, phone: true },
    orderBy: { name: "asc" },
  });
}
