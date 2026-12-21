import { Router } from "express";
import { z } from "zod";
import { loginSchema, ROLES } from "@tara/shared";
import { env } from "../../config.js";
import { requireAuth, verifyCsrfOrigin } from "../../middleware/auth.js";
import { asyncHandler, AppError } from "../../middleware/error.js";
import {
  listTeamUsers,
  loginWithPassword,
  registerUser,
  revokeRefreshToken,
  rotateRefreshToken,
} from "./service.js";

const registerSchema = z.object({
  name: z.string().trim().min(2, "Enter your full name").max(120),
  email: z.string().trim().email("Enter a valid email address"),
  phone: z.string().trim().max(20).optional(),
  password: z.string().min(8, "Password must be at least 8 characters"),
  role: z.enum(ROLES).optional(),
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

export const authRouter = Router();

authRouter.post(
  "/register",
  asyncHandler(async (req, res) => {
    const input = registerSchema.parse(req.body);
    const result = await registerUser(input);
    res.cookie(COOKIE_NAME, result.refreshToken, cookieOptions());
    res.status(201).json({ accessToken: result.accessToken, user: result.user });
  })
);

authRouter.post(
  "/login",
  asyncHandler(async (req, res) => {
    const { email, password } = loginSchema.parse(req.body);
    const result = await loginWithPassword(email, password);
    res.cookie(COOKIE_NAME, result.refreshToken, cookieOptions());
    res.json({ accessToken: result.accessToken, user: result.user });
  })
);

authRouter.post(
  "/refresh",
  verifyCsrfOrigin,
  asyncHandler(async (req, res) => {
    const raw = req.cookies?.[COOKIE_NAME] as string | undefined;
    if (!raw) throw new AppError(401, "REFRESH_MISSING", "No active session.");
    const result = await rotateRefreshToken(raw);
    res.cookie(COOKIE_NAME, result.refreshToken, cookieOptions());
    res.json({ accessToken: result.accessToken, user: result.user });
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
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json({ user: req.user });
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
