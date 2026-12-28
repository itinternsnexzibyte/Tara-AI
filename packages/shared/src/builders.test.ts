import { describe, expect, it } from "vitest";
import { builderFor, builderSeo, groupByBuilder } from "./index.js";

const project = (name: string, developer: string | null) => ({ name, developer, location: { name: "Kokapet" } });

describe("builders", () => {
  it("recognises a builder under each spelling in the records", () => {
    expect(builderFor("Sumadhura Infracon Pvt Ltd")).toEqual(builderFor(" sumadhura "));
    expect(builderFor("MSN Reality")).toMatchObject({ slug: "msn-realty", name: "MSN Realty" });
    expect(builderFor("DSR Infra Projects")?.slug).not.toBe(builderFor("DSR Builders and Developers")?.slug);
  });
  it("gives a new builder a page of its own, without a logo", () => {
    expect(builderFor("Lake & Sons Homes")).toEqual({ slug: "lake-and-sons-homes", name: "Lake & Sons Homes" });
    for (const none of [null, undefined, "", " - "]) expect(builderFor(none)).toBeNull();
  });
  it("groups projects by builder and leaves out those that name none", () => {
    const groups = groupByBuilder([project("The Olympus", "Sumadhura"), project("Sample", null), project("Rise", "Alekhya Homes"), project("Acropolis", "Sumadhura Infracon Pvt Ltd")]);
    expect(groups.map((g) => [g.builder.name, g.projects.map((p) => p.name)])).toEqual([["Alekhya Homes", ["Rise"]], ["Sumadhura Group", ["The Olympus", "Acropolis"]]]);
    expect(builderSeo(groups[1]!.builder, groups[1]!.projects).description).toBe("2 projects by Sumadhura Group in Kokapet: The Olympus, Acropolis.");
  });
});
