import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { prisma } from "@tara/db";
import { env, logger } from "./config.js";
import { oldSiteRedirects } from "./redirects.js";
import { searchFiles, website } from "./website.js";
import { errorHandler } from "./middleware/error.js";
import { apiRateLimit, submissionLimit } from "./middleware/rateLimit.js";
import { adminRouter } from "./modules/admin/routes.js";
import { articlesRouter } from "./modules/articles/routes.js";
import { aiAgentRouter } from "./modules/ai-agent/routes.js";
import { aiDepartmentRouter } from "./modules/ai-department/routes.js";
import { authRouter } from "./modules/auth/routes.js";
import { chatRouter } from "./modules/chat/routes.js";
import { conversationsRouter } from "./modules/conversations/routes.js";
import { dashboardRouter } from "./modules/dashboard/routes.js";
import { favouritesRouter } from "./modules/favourites/routes.js";
import { extensionsRouter } from "./modules/extensions/routes.js";
import { knowledgeRouter } from "./modules/knowledge/routes.js";
import { leadsRouter } from "./modules/leads/routes.js";
import { listingsRouter } from "./modules/listings/routes.js";
import { marketingRouter } from "./modules/marketing/routes.js";
import { operationsRouter } from "./modules/operations/routes.js";
import { projectsRouter } from "./modules/projects/routes.js";
import { reportsRouter } from "./modules/reports/routes.js";
import { salesRouter } from "./modules/sales/routes.js";
import { submissionsRouter } from "./modules/submissions/routes.js";
import { tdsRouter } from "./modules/tds/routes.js";
import { usersAndMediaRouter } from "./modules/users/routes.js";
import { webhooksRouter } from "./modules/webhooks/routes.js";

/** Routes that receive files as base64. Everything else keeps the small body limit. */
const UPLOAD_PATHS = /^\/api\/((projects|manage\/listings|manage\/articles)\/[^/]+\/media|marketing\/assets|knowledge-documents|leads\/import(\/parse)?)$/;

/** Owners send photos without an account, so this one path accepts a large body from anyone. */
const SUBMISSION_PATH = "/api/public/submissions";

export function createApp() {
  const app = express();
  // Render puts one proxy in front of the app; without this every visitor shares one rate limit
  if (env.NODE_ENV === "production") app.set("trust proxy", 1);

  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(
    cors({
      origin: env.CORS_ORIGIN.split(",").map((o) => o.trim()),
      credentials: true,
    })
  );
  app.use(cookieParser());
  const keepRaw = (req: unknown, _res: unknown, buf: Buffer) => {
    (req as { rawBody?: string }).rawBody = buf.toString("utf8");
  };
  // Checked before the body is read, so nobody can make the server read large files without limit
  app.use(SUBMISSION_PATH, submissionLimit());
  const smallJson = express.json({ limit: "2mb", verify: keepRaw });
  const uploadJson = express.json({ limit: "15mb" });
  app.use((req, res, next) =>
    ((UPLOAD_PATHS.test(req.path) && req.headers.authorization) || req.path === SUBMISSION_PATH ? uploadJson : smallJson)(req, res, next)
  );
  app.use(
    express.urlencoded({
      extended: false,
      limit: "2mb",
      verify: keepRaw,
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

  // Every upload gets a new name, so a stored copy never goes out of date
  app.use("/uploads", express.static(path.resolve(process.cwd(), "uploads"), { maxAge: "365d", immutable: true }));

  app.use(searchFiles);
  app.use("/api", apiRateLimit());
  app.use("/api/auth", authRouter);
  app.use("/api", dashboardRouter);
  app.use("/api", projectsRouter);
  app.use("/api", listingsRouter);
  app.use("/api", favouritesRouter);
  app.use("/api", submissionsRouter);
  app.use("/api", articlesRouter);
  app.use("/api", leadsRouter);
  app.use("/api", chatRouter);
  app.use("/api", conversationsRouter);
  app.use("/api", salesRouter);
  app.use("/api", marketingRouter);
  app.use("/api", knowledgeRouter);
  app.use("/api", aiAgentRouter);
  app.use("/api", webhooksRouter);
  app.use("/api", reportsRouter);
  app.use("/api", adminRouter);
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
    // The homepage used to live at /home behind a login
    app.get("/home", (req, res) => res.redirect(301, `/${req.originalUrl.slice("/home".length).replace(/^\//, "")}`));
    app.use(oldSiteRedirects);
    app.use(website(webDist));
  } else {
    if (env.NODE_ENV === "production") {
      logger.warn("The website is not built here, so this server answers only the API: no pages, page previews or old-site redirects. Build with `pnpm build` to serve both.");
    }
    app.use((_req, res) => {
      res.status(404).json({ code: "NOT_FOUND", message: "Endpoint not found." });
    });
  }

  app.use(errorHandler);
  return app;
}
