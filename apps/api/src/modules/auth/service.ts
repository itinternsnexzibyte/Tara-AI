import crypto from "node:crypto";
import argon2 from "argon2";
import jwt from "jsonwebtoken";
import { prisma } from "@tara/db";
import { getTemperatureThresholds, type Role } from "@tara/shared";
import { env, logger } from "../../config.js";
import { getEmail, publicWebUrl } from "../../lib/providers.js";
import { forgetSession } from "../../middleware/auth.js";
import { AppError } from "../../middleware/error.js";
import { getRolePermissions } from "../access/permissions.js";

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

async function openSession(user: { id: string; email: string; name: string; role: string }) {
  const rawRefresh = crypto.randomBytes(40).toString("hex");
  await prisma.refreshToken.create({
    data: { userId: user.id, tokenHash: hashToken(rawRefresh), expiresAt: new Date(Date.now() + REFRESH_TTL_MS) },
  });
  return { accessToken: signAccessToken(user), refreshToken: rawRefresh, ...(await describeSession(user)) };
}

/** What the web app needs to show the right screens: the user, their permissions and lead thresholds. */
export async function describeSession(user: { id: string; email: string; name: string; role: string }) {
  return {
    user: { id: user.id, email: user.email, name: user.name, role: user.role as Role },
    permissions: await getRolePermissions(user.role as Role),
    thresholds: getTemperatureThresholds(),
  };
}

/** Signs a user out everywhere. Used after password, role or active-flag changes. */
export async function revokeAllSessions(userId: string): Promise<void> {
  await prisma.refreshToken.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
  forgetSession(userId);
}

async function audit(userId: string, action: string, detail: object = {}) {
  await prisma.auditLog.create({
    data: { userId, action, entityType: "USER", entityId: userId, detailJson: JSON.stringify(detail) },
  });
}

/** Public sign-up creates website customer accounts only. Staff accounts are created by an administrator. */
export async function registerUser(input: { name: string; email: string; phone?: string; password: string }) {
  const email = input.email.toLowerCase().trim();
  if (await prisma.user.findUnique({ where: { email } })) {
    throw new AppError(409, "EMAIL_EXISTS", "An account with this email already exists.", {
      email: "Email is already registered",
    });
  }
  const user = await prisma.user.create({
    data: {
      name: input.name.trim(),
      email,
      phone: input.phone?.trim() || null,
      passwordHash: await argon2.hash(input.password),
      role: "CUSTOMER",
    },
  });
  await audit(user.id, "AUTH_REGISTER", { role: user.role });
  return openSession(user);
}

export async function loginWithPassword(email: string, password: string) {
  const user = await prisma.user.findUnique({ where: { email: email.toLowerCase().trim() } });
  if (!user?.active || !(await argon2.verify(user.passwordHash, password))) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password.");
  }
  await audit(user.id, "AUTH_LOGIN");
  return openSession(user);
}

export async function rotateRefreshToken(rawRefresh: string) {
  const existing = await prisma.refreshToken.findUnique({
    where: { tokenHash: hashToken(rawRefresh) },
    include: { user: true },
  });
  if (!existing || existing.revokedAt || existing.expiresAt < new Date() || !existing.user.active) {
    throw new AppError(401, "REFRESH_INVALID", "Session expired. Please sign in again.");
  }
  await prisma.refreshToken.update({ where: { id: existing.id }, data: { revokedAt: new Date() } });
  return openSession(existing.user);
}

export async function changePassword(userId: string, current: string, next: string) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (!(await argon2.verify(user.passwordHash, current))) {
    throw new AppError(400, "WRONG_PASSWORD", "Your current password is not correct.", {
      currentPassword: "Not correct",
    });
  }
  await setPassword(userId, next);
  await audit(userId, "PASSWORD_CHANGED");
  return openSession(user);
}

export async function setPassword(userId: string, password: string) {
  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash: await argon2.hash(password), passwordChangedAt: new Date(Date.now() - 1000) },
  });
  await revokeAllSessions(userId);
}

/** Always answers the same way, so nobody can find out which emails have accounts. */
export async function requestPasswordReset(email: string): Promise<void> {
  const user = await prisma.user.findUnique({ where: { email: email.toLowerCase().trim() } });
  if (!user?.active) return;
  const mail = getEmail();
  if (!mail.isConfigured()) {
    logger.error("Password reset requested, but email is not configured (set BREVO_API_KEY or SMTP_*).");
    return;
  }
  const raw = crypto.randomBytes(32).toString("hex");
  await prisma.passwordResetToken.create({
    data: { userId: user.id, tokenHash: hashToken(raw), expiresAt: new Date(Date.now() + 60 * 60 * 1000) },
  });
  const link = `${publicWebUrl()}/reset-password?token=${raw}`;
  await mail
    .sendEmail({
      to: user.email,
      subject: "Reset your Tara AI password",
      text: `Open this link within 1 hour to set a new password: ${link}\n\nIf you did not ask for this, ignore this email.`,
      html: `<p>Open this link within 1 hour to set a new password:</p><p><a href="${link}">Reset password</a></p><p>If you did not ask for this, ignore this email.</p>`,
    })
    .catch((err: Error) => logger.error({ err: err.message }, "Password reset email failed"));
  await audit(user.id, "PASSWORD_RESET_REQUESTED");
}

export async function resetPassword(raw: string, password: string): Promise<void> {
  const token = await prisma.passwordResetToken.findUnique({ where: { tokenHash: hashToken(raw) }, include: { user: true } });
  const used = token
    ? await prisma.passwordResetToken.updateMany({
        where: { id: token.id, usedAt: null, expiresAt: { gt: new Date() } },
        data: { usedAt: new Date() },
      })
    : { count: 0 };
  if (!token?.user.active || used.count === 0) {
    throw new AppError(400, "RESET_INVALID", "This reset link has expired or was already used. Request a new one.");
  }
  await setPassword(token.userId, password);
  await audit(token.userId, "PASSWORD_RESET");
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
    where: { active: true, role: { not: "CUSTOMER" } },
    select: { id: true, name: true, email: true, role: true, phone: true },
    orderBy: { name: "asc" },
  });
}
