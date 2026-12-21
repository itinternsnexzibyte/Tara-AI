import { Router } from "express";
import { dashboardFilterSchema } from "@tara/shared";
import { requireAuth, requireRoles } from "../../middleware/auth.js";
import { asyncHandler } from "../../middleware/error.js";
import {
  getAdminDashboard,
  getExecutiveDashboard,
  getManagerDashboard,
} from "./service.js";

export const dashboardRouter: Router = Router();

dashboardRouter.get(
  "/dashboard/admin",
  requireAuth,
  requireRoles("ADMIN"),
  asyncHandler(async (req, res) => {
    const filters = dashboardFilterSchema.parse(req.query);
    const data = await getAdminDashboard(req.user!, filters);
    res.json(data);
  })
);

dashboardRouter.get(
  "/dashboard/manager",
  requireAuth,
  requireRoles("ADMIN", "MANAGER"),
  asyncHandler(async (req, res) => {
    const filters = dashboardFilterSchema.parse(req.query);
    const data = await getManagerDashboard(req.user!, filters);
    res.json(data);
  })
);

dashboardRouter.get(
  "/dashboard/executive",
  requireAuth,
  requireRoles("ADMIN", "MANAGER", "EXECUTIVE"),
  asyncHandler(async (req, res) => {
    const filters = dashboardFilterSchema.parse(req.query);
    const data = await getExecutiveDashboard(req.user!, filters);
    res.json(data);
  })
);
