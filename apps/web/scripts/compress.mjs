// Stores a Brotli and a gzip copy beside every script and stylesheet, so the server never compresses them itself.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";

const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../dist");
let before = 0;
let after = 0;
for (const dir of [dist, path.join(dist, "assets")]) {
  for (const name of fs.readdirSync(dir).filter((f) => /\.(js|css|svg)$/.test(f))) {
    const file = path.join(dir, name);
    const body = fs.readFileSync(file);
    const br = zlib.brotliCompressSync(body, { params: { [zlib.constants.BROTLI_PARAM_SIZE_HINT]: body.length } });
    fs.writeFileSync(`${file}.br`, br);
    fs.writeFileSync(`${file}.gz`, zlib.gzipSync(body, { level: 9 }));
    before += body.length;
    after += br.length;
  }
}
console.log(`[compress] ${Math.round(before / 1024)} KB of scripts and styles became ${Math.round(after / 1024)} KB.`);
