import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pino from "pino";
import { envSchema, type EnvConfig } from "@tara/shared";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootEnv = path.resolve(__dirname, "../../../.env");
if (fs.existsSync(rootEnv)) {
  for (const line of fs.readFileSync(rootEnv, "utf8").split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#") || !t.includes("=")) continue;
    const eq = t.indexOf("=");
    const k = t.slice(0, eq).trim();
    const v = t.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
    if (!process.env[k]) process.env[k] = v;
  }
}

const parsedEnv = envSchema.parse(process.env);
const insecureSecrets = (["JWT_ACCESS_SECRET", "JWT_REFRESH_SECRET"] as const).filter((k) =>
  /change-(me|in-prod)/.test(parsedEnv[k])
);
if (parsedEnv.NODE_ENV === "production") {
  // Never sign production sessions with a secret that is published in this repository
  for (const k of insecureSecrets) parsedEnv[k] = crypto.randomBytes(48).toString("hex");
}
export const env: EnvConfig = {
  ...parsedEnv,
  LLM_API_KEY: parsedEnv.LLM_API_KEY || parsedEnv.OPENAI_API_KEY || parsedEnv.ANTHROPIC_API_KEY || "",
};

export const logger = pino({
  level: env.NODE_ENV === "test" ? "silent" : env.NODE_ENV === "production" ? "info" : "debug",
  redact: {
    paths: ["req.headers.authorization", "req.headers.cookie", "password", "token"],
    censor: "[REDACTED]",
  },
});

if (parsedEnv.NODE_ENV === "production" && insecureSecrets.length > 0) {
  logger.error(
    { missing: insecureSecrets },
    "JWT secrets are not set. Using random ones for this run, so everyone is signed out on each restart."
  );
}
