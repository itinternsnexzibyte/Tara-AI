import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { groupByBuilder } from "@tara/shared";
import { FLATS } from "../modules/projects/flats.data.js";

const logos = new URL("../../../web/public/images/builders/", import.meta.url);

describe("builder logos", () => {
  it("covers every supplied flat, and has a file for each logo", () => {
    const groups = groupByBuilder(FLATS.map(([name, developer]) => ({ name, developer })));
    expect(groups).toHaveLength(48);
    expect(groups.flatMap((g) => g.projects)).toHaveLength(FLATS.length);
    const files = groups.flatMap((g) => g.builder.logo?.file ?? []);
    expect(fs.readdirSync(logos).sort()).toEqual(files.map((f) => `${f}.webp`).sort());
  });
});
