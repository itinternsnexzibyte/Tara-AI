import path from "node:path";
import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { prisma } from "@tara/db";
import { env } from "./config.js";
import { errorHandler } from "./middleware/error.js";
import { authRouter } from "./modules/auth/routes.js";
import { chatRouter } from "./modules/chat/routes.js";
import { leadsRouter } from "./modules/leads/routes.js";
import { operationsRouter } from "./modules/operations/routes.js";
import { projectsRouter } from "./modules/projects/routes.js";
import { tdsRouter } from "./modules/tds/routes.js";
import { usersAndMediaRouter } from "./modules/users/routes.js";

export function createApp() {
  const app = express();

  app.use(helmet());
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

  app.get("/api/health", async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({ status: "ok", db: "connected", timestamp: new Date().toISOString() });
    } catch {
      res.status(503).json({ status: "degraded", db: "disconnected" });
    }
  });

  app.use("/uploads", express.static(path.resolve(process.cwd(), "uploads")));

  app.use("/api/auth", authRouter);
  app.use("/api", projectsRouter);
  app.use("/api", leadsRouter);
  app.use("/api", chatRouter);
  app.use("/api", operationsRouter);
  app.use("/api", usersAndMediaRouter);
  app.use("/api", tdsRouter);

  app.use((_req, res) => {
    res.status(404).json({ code: "NOT_FOUND", message: "Endpoint not found." });
  });

  app.use(errorHandler);
  return app;
}
