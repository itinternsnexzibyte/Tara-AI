import { defineConfig } from "vitest/config";

// Test files share one database, so they run one after another
export default defineConfig({ test: { include: ["src/tests/**/*.test.ts"], fileParallelism: false, testTimeout: 20_000 } });
