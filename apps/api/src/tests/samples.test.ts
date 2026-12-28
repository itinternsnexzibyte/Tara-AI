import { afterAll, expect, it } from "vitest";
import { prisma } from "@tara/db";
import { archiveSampleProjects, SAMPLE_SLUGS } from "../modules/projects/samples.js";

// The sample that no other test reads. Only this one is given an old date, so the rest stay as they are
const slug = SAMPLE_SLUGS.find((s) => s === "tellapur-garden-villas")!;
let before: { status: string; updatedAt: Date } | undefined;
afterAll(async () => {
  if (before) await prisma.project.update({ where: { slug }, data: before });
});

it("archives an untouched sample once, and leaves it alone after staff restore it", async () => {
  before = await prisma.project.findUniqueOrThrow({ where: { slug }, select: { status: true, updatedAt: true } });
  const status = async () => (await prisma.project.findUniqueOrThrow({ where: { slug } })).status;
  await prisma.project.update({ where: { slug }, data: { updatedAt: new Date("2026-12-21T00:00:00Z") } });
  await archiveSampleProjects([slug]);
  expect(await status()).toBe("ARCHIVED");
  await prisma.project.update({ where: { slug }, data: { status: "READY" } });
  await archiveSampleProjects([slug]);
  expect(await status()).toBe("READY");
});
