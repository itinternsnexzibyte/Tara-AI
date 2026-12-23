// Writes the smaller AVIF and WebP copies of public/images/projects/*.jpg that the site serves.
// Needs sharp, which is not a project dependency. Install it in any other folder, then run this
// with SHARP_FROM set to the full path of a file in that folder.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(process.env.SHARP_FROM ?? import.meta.url);
const sharp = require("sharp");
const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../public/images/projects");

for (const file of fs.readdirSync(dir).filter((f) => f.endsWith(".jpg")))
  for (const width of [640, 828, 1344]) {
    const out = path.join(dir, `${path.parse(file).name}-${width}`);
    if (fs.existsSync(`${out}.avif`)) continue; // delete a copy to make it again
    const image = sharp(path.join(dir, file)).resize({ width, withoutEnlargement: true });
    await image.clone().avif({ quality: 52 }).toFile(`${out}.avif`);
    await image.clone().webp({ quality: 74 }).toFile(`${out}.webp`);
  }
