// Fails when the built app has grown past its limits. Run after a build.
// The limits leave about 5% above the size of December 2026. Raise one only
// together with the reason in docs/DECISIONS.md. FIX-02 raised the two for
// everything. What a phone loads first kept its limit.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";

const folder = "web/dist/assets";
const files = readdirSync(folder)
  .filter((name) => /\.(js|css)$/.test(name))
  .map((name) => {
    const content = readFileSync(path.join(folder, name));
    return { name, bytes: content.length, zipped: gzipSync(content).length };
  });
const html = readFileSync("web/dist/index.html", "utf8");
const first = files.filter(({ name }) => html.includes(name));
const later = files.filter((file) => !first.includes(file));
const sum = (list: typeof files, unit: "bytes" | "zipped") =>
  list.reduce((total, file) => total + file[unit], 0);

const sizes = [
  ["Everything", sum(files, "bytes"), 536_000],
  ["Everything, compressed", sum(files, "zipped"), 184_500],
  ["Loaded first", sum(first, "bytes"), 297_000],
  ["Loaded first, compressed", sum(first, "zipped"), 96_500],
  ["Largest screen", Math.max(...later.map((f) => f.bytes)), 45_000],
] as const;
for (const [what, size, limit] of sizes) {
  console.log(what, size, "of", limit);
  if (size > limit) {
    console.error(`${what} is over its limit`);
    process.exitCode = 1;
  }
}
