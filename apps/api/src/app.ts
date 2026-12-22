import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import { prisma } from "@tara/db";
import { env } from "./config.js";
import { errorHandler } from "./middleware/error.js";
import { aiDepartmentRouter } from "./modules/ai-department/routes.js";
import { authRouter } from "./modules/auth/routes.js";
import { chatRouter } from "./modules/chat/routes.js";
import { dashboardRouter } from "./modules/dashboard/routes.js";
import { extensionsRouter } from "./modules/extensions/routes.js";
import { leadsRouter } from "./modules/leads/routes.js";
import { operationsRouter } from "./modules/operations/routes.js";
import { projectsRouter } from "./modules/projects/routes.js";
import { tdsRouter } from "./modules/tds/routes.js";
import { usersAndMediaRouter } from "./modules/users/routes.js";

export function createApp() {
  const app = express();

  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(
    cors({
      origin: env.CORS_ORIGIN.split(",").map((o) => o.trim()),
      credentials: true,
    })
  );
  app.use(cookieParser());
  app.use(
    express.json({
      limit: "2mb",
      verify: (req, _res, buf) => {
        (req as unknown as { rawBody?: string }).rawBody = buf.toString("utf8");
      },
    })
  );
  app.use(
    express.urlencoded({
      extended: false,
      limit: "2mb",
      verify: (req, _res, buf) => {
        (req as unknown as { rawBody?: string }).rawBody = buf.toString("utf8");
      },
    })
  );

  app.get("/api/health", async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({ status: "ok", db: "connected", timestamp: new Date().toISOString() });
    } catch {
      res.status(503).json({ status: "degraded", db: "disconnected" });
    }
  });

  app.use("/uploads", express.static(path.resolve(process.cwd(), "uploads")));

  app.use(
    "/api",
    rateLimit({
      windowMs: 15 * 60 * 1000,
      max: env.NODE_ENV === "test" ? 5000 : 600,
      standardHeaders: true,
      legacyHeaders: false,
    })
  );
  app.use("/api/auth", authRouter);
  app.use("/api", dashboardRouter);
  app.use("/api", projectsRouter);
  app.use("/api", leadsRouter);
  app.use("/api", chatRouter);
  app.use("/api", operationsRouter);
  app.use("/api", usersAndMediaRouter);
  app.use("/api", tdsRouter);
  app.use("/api", extensionsRouter);
  app.use("/api", aiDepartmentRouter);

  app.use("/api", (_req, res) => {
    res.status(404).json({ code: "NOT_FOUND", message: "API endpoint not found." });
  });

  // Serve built frontend SPA when deployed as a unified full-stack service (e.g. Render)
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const webDist = path.resolve(__dirname, "../../web/dist");
  if (fs.existsSync(path.join(webDist, "index.html"))) {
    app.use(express.static(webDist));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(webDist, "index.html"));
    });
  } else {
    app.use((_req, res) => {
      res.status(404).json({ code: "NOT_FOUND", message: "Endpoint not found." });
    });
  }

  app.use(errorHandler);
  return app;
}
