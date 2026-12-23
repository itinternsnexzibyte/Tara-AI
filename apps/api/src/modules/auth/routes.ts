import { Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { loginSchema } from "@tara/shared";
import { env } from "../../config.js";
import { requireAuth, requireSession, verifyCsrfOrigin } from "../../middleware/auth.js";
import { asyncHandler, AppError } from "../../middleware/error.js";
import {
  changePassword,
  describeSession,
  listTeamUsers,
  loginWithPassword,
  registerUser,
  requestPasswordReset,
  resetPassword,
  revokeRefreshToken,
  rotateRefreshToken,
} from "./service.js";

const registerSchema = z.object({
  name: z.string().trim().min(2, "Enter your full name").max(120),
  email: z.string().trim().email("Enter a valid email address"),
  phone: z.string().trim().max(20).optional(),
  password: z.string().min(8, "Password must be at least 8 characters").max(200),
});

const COOKIE_NAME = "tara_refresh";

function cookieOptions() {
  const isProd = env.NODE_ENV === "production";
  return {
    httpOnly: true,
    sameSite: (isProd ? "none" : "lax") as "none" | "lax",
    secure: isProd,
    path: "/api/auth",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  };
}

function publicSession({ refreshToken: _cookieOnly, ...session }: Awaited<ReturnType<typeof loginWithPassword>>) {
  return session;
}

const passwordSchema = z.string().min(8, "Password must be at least 8 characters").max(200);

/** Slows password guessing without locking anyone out for long. */
const credentialLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.NODE_ENV === "test" ? 5000 : 20,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: { code: "RATE_LIMITED", message: "Too many attempts. Please wait a few minutes and try again." },
});
const resetLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: env.NODE_ENV === "test" ? 5000 : 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { code: "RATE_LIMITED", message: "Too many requests. Please try again later." },
});

export const authRouter = Router();

authRouter.post(
  "/register",
  resetLimiter,
  asyncHandler(async (req, res) => {
    const input = registerSchema.parse(req.body);
    const result = await registerUser(input);
    res.cookie(COOKIE_NAME, result.refreshToken, cookieOptions());
    res.status(201).json(publicSession(result));
  })
);

authRouter.post(
  "/login",
  credentialLimiter,
  asyncHandler(async (req, res) => {
    const { email, password, portal } = loginSchema.parse(req.body);
    const result = await loginWithPassword(email, password, portal);
    res.cookie(COOKIE_NAME, result.refreshToken, cookieOptions());
    res.json(publicSession(result));
  })
);

authRouter.post(
  "/refresh",
  verifyCsrfOrigin,
  asyncHandler(async (req, res) => {
    const raw = req.cookies?.[COOKIE_NAME] as string | undefined;
    if (!raw) {
      // The website asks on every first visit, where having no session is normal and not an error
      if (req.query.optional === "1") return void res.status(204).end();
      throw new AppError(401, "REFRESH_MISSING", "No active session.");
    }
    const result = await rotateRefreshToken(raw);
    res.cookie(COOKIE_NAME, result.refreshToken, cookieOptions());
    res.json(publicSession(result));
  })
);

authRouter.post(
  "/logout",
  verifyCsrfOrigin,
  asyncHandler(async (req, res) => {
    const raw = req.cookies?.[COOKIE_NAME] as string | undefined;
    await revokeRefreshToken(raw);
    res.clearCookie(COOKIE_NAME, { path: "/api/auth" });
    res.json({ ok: true });
  })
);

authRouter.get(
  "/me",
  requireSession,
  asyncHandler(async (req, res) => {
    res.json(await describeSession(req.user!));
  })
);

authRouter.post(
  "/change-password",
  requireSession,
  credentialLimiter,
  asyncHandler(async (req, res) => {
    const input = z.object({ currentPassword: z.string().min(1), newPassword: passwordSchema }).parse(req.body);
    const result = await changePassword(req.user!.id, input.currentPassword, input.newPassword);
    res.cookie(COOKIE_NAME, result.refreshToken, cookieOptions());
    res.json(publicSession(result));
  })
);

authRouter.post(
  "/forgot-password",
  resetLimiter,
  asyncHandler(async (req, res) => {
    const { email } = z.object({ email: z.string().trim().email() }).parse(req.body);
    await requestPasswordReset(email);
    res.json({ ok: true, message: "If this email has an account, a reset link is on its way." });
  })
);

authRouter.post(
  "/reset-password",
  resetLimiter,
  asyncHandler(async (req, res) => {
    const { token, password } = z.object({ token: z.string().min(20).max(200), password: passwordSchema }).parse(req.body);
    await resetPassword(token, password);
    res.json({ ok: true });
  })
);

authRouter.get(
  "/users",
  requireAuth,
  asyncHandler(async (_req, res) => {
    const users = await listTeamUsers();
    res.json({ items: users });
  })
);
