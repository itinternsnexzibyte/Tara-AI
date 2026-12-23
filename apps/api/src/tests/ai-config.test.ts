import { expect, it } from "vitest";
import { prisma } from "@tara/db";
import { admin, as } from "./helpers.js";

it("opens the AI settings when several screens ask for them first at the same moment", async () => {
  const call = as(await admin());
  const kept = await prisma.aiAgentConfig.findUnique({ where: { id: "default" } });
  await prisma.aiAgentConfig.deleteMany();
  try {
    const all = await Promise.all(Array.from({ length: 5 }, () => call("get", "/ai-agent/config")));
    expect(all.map((r) => r.status)).toEqual([200, 200, 200, 200, 200]);
  } finally {
    if (kept) await prisma.aiAgentConfig.upsert({ where: { id: "default" }, create: kept, update: kept });
  }
});
