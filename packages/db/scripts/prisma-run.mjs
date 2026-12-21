import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const pkgRoot = path.resolve(__dirname, "..");

// Load root .env if present
const rootEnvPath = path.resolve(pkgRoot, "../../.env");
if (fs.existsSync(rootEnvPath)) {
  const lines = fs.readFileSync(rootEnvPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
    if (!process.env[key]) process.env[key] = val;
  }
}

const dbUrl = process.env.DATABASE_URL || "file:./dev.db";
const isPostgres = dbUrl.startsWith("postgres://") || dbUrl.startsWith("postgresql://");
const schemaPath = isPostgres
  ? path.join(pkgRoot, "prisma/schema.prisma")
  : path.join(pkgRoot, "prisma/schema.sqlite.prisma");

const args = [...process.argv.slice(2), `--schema=${schemaPath}`];
const bin = process.platform === "win32" ? "prisma.cmd" : "prisma";
const localBin = path.join(pkgRoot, "node_modules/.bin", bin);

console.log(`[db] Using ${isPostgres ? "PostgreSQL" : "SQLite (local dev)"} schema: ${path.basename(schemaPath)}`);
execFileSync(localBin, args, {
  cwd: pkgRoot,
  stdio: "inherit",
  env: { ...process.env, DATABASE_URL: dbUrl },
  shell: process.platform === "win32",
});
