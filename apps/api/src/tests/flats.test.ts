import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@tara/db";
import { FLATS } from "../modules/projects/flats.data.js";
import { addMissingFlats, flatToProject } from "../modules/projects/flats.js";
import { handleTaraChatMessage } from "../modules/chat/service.js";
import { listProjects } from "../modules/projects/service.js";

const slugs = FLATS.map((r) => flatToProject(r).slug);
let before: string[] = [];

describe("flats catalogue", () => {
  beforeAll(async () => {
    before = (await prisma.project.findMany({ where: { slug: { in: slugs } }, select: { slug: true } })).map((p) => p.slug);
    await addMissingFlats();
  });
  afterAll(async () => {
    await prisma.project.deleteMany({ where: { slug: { in: slugs.filter((s) => !before.includes(s)) } } });
  });

  it("adds each flat once and keeps staff changes", async () => {
    expect(new Set(slugs).size).toBe(85);
    const where = { slug: "alekhya-rise" };
    const { description } = await prisma.project.findUniqueOrThrow({ where });
    await prisma.project.update({ where, data: { description: "Edited by staff" } });
    expect(await addMissingFlats()).toBe(0);
    expect((await prisma.project.findUniqueOrThrow({ where })).description).toBe("Edited by staff");
    await prisma.project.update({ where, data: { description } });
    expect(await prisma.project.count({ where: { slug: { in: slugs } } })).toBe(85);
  });

  it("finds them by area, status and developer, but not by a budget they have no price for", async () => {
    const resale = await listProjects({ location: "Kokapet", status: "RESALE" });
    expect(resale.items.map((p) => p.slug)).toContain("ncc-urban-one");
    expect((await listProjects({ search: "Lansum Endpoint" })).items).toHaveLength(3);
    const affordable = await listProjects({ maxBudgetPaise: 1_500_000_000 });
    expect(affordable.items.every((p) => p.minPricePaise > 0)).toBe(true);
  });

  it("has Tara answer about the project a visitor names, without another project's price", async () => {
    const sessionId = crypto.randomUUID();
    const price = await handleTaraChatMessage({ sessionId, content: "price of My Home Grava", quiet: true });
    expect(price.reply).toContain("My Home Grava is on request");
    expect(price.reply).not.toContain("₹");
    const about = await handleTaraChatMessage({ sessionId, content: "Tell me about Skyven", quiet: true });
    expect(about.reply).toContain("Skyven is a 4 BHK apartment project by Einfra & PVR in Kokapet");
    await prisma.conversation.deleteMany({ where: { id: sessionId } });
  });
});
