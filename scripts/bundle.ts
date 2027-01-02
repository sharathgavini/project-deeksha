// Fails when the built app has grown past its limits. Run after a build.
// 04C–07 add lazy Body, Life, Reporting and Access screens. Only the total
// allowance changes. See docs/DECISIONS.md for measured sizes.
// The limits leave about 5% above the size of December 2026. Raise one only
// together with the reason in docs/DECISIONS.md. FIX-02 raised the two for
// everything, and the daily use fixes these two and what a phone loads first,
// compressed, by 1.6%. Phone use raised what loads first by 0.7% and 0.5%. The
// content calendar raised it by as much again, and everything by 2.7%. Meals
// raised everything by 8%, all of it in screens that load when they are opened,
// and several dishes in a meal and what to buy raised it by another 4%.
// Workouts made in their block raised everything, compressed, by 1.8%. Several
// meals in one form and the learning calendar with its study plans raised
// everything by 2.5% and 3.5%, and what loads first by 0.5% and 0.7%. The
// Recovery layout and the other Health tabs raised everything by 0.6%.
// The 32 Rehab movements and the body areas raised everything by 1.6% and 1.5%,
// and what loads first by 0.3% and 0.5%.
// GLASS-1 (see-through cards, the dock, the day line and the cards of Today)
// raised everything by 2% and what loads first by 2.5%. Its two pictures are
// not counted here. A page loads one of them, of about 40 kB.
// GLASS-2 (a scene for each screen and the choice in More) raised what loads
// first by 0.6%. It has the addresses of 16 pictures, and loads one.
// CALM-1 (closed rows and a menu in the block and its editor) raised
// everything by 0.8%.
// CALM-2 and MOTION-1 (calmer screens, the graphs, what stands out and how
// screens and sheets move) raised everything by 3.7% and what loads first by 4.9%.
// THEME-1 (four themes, chosen in More) raised what loads first by 1.3% and
// everything by 0.4%: the colours of two themes and the addresses of 8 pictures.
// NOTE-1 (the daily note of an assistant and its switch) raised everything by 0.3%.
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
  ["Everything", sum(files, "bytes"), 850_500],
  ["Everything, compressed", sum(files, "zipped"), 304_000],
  ["Loaded first", sum(first, "bytes"), 345_500],
  ["Loaded first, compressed", sum(first, "zipped"), 112_000],
  ["Largest screen", Math.max(...later.map((f) => f.bytes)), 45_000],
] as const;
for (const [what, size, limit] of sizes) {
  console.log(what, size, "of", limit);
  if (size > limit) {
    console.error(`${what} is over its limit`);
    process.exitCode = 1;
  }
}
