import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
  // More browsers at once slow the server's password checks until pages miss their time limits
  workers: 3,
  use: {
    baseURL: "http://localhost:4000",
    headless: true,
    channel: "msedge",
    // A visitor who already filled in the opening form; e2e/welcome.spec.ts tests the form itself
    storageState: { cookies: [], origins: [{ origin: "http://localhost:4000", localStorage: [{ name: "thp.welcomed", value: "yes" }] }] },
  },
});
