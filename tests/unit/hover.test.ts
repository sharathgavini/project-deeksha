// After a tap a phone keeps :hover on what was tapped, or on what moved there.
import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import { test } from "node:test";

test("a hover style is only for what can hover", () => {
  const loose: string[] = [];
  for (const file of globSync("web/**/*.css", {
    exclude: (name) => name === "dist" || name.endsWith("/dist"),
  })) {
    if (/[\\/]dist[\\/]/.test(file)) continue;
    const css = readFileSync(file, "utf8").replace(/\/\*[^]*?\*\//g, "");
    const open: string[] = [];
    for (const [, text, mark] of css.matchAll(/([^{};]*)([{};])/g)) {
      if (mark === "}") open.pop();
      if (mark !== "{") continue;
      if (
        text.includes(":hover") &&
        !open.some((o) => /@media \(hover: hover\)/.test(o))
      )
        loose.push(file + ": " + text.trim());
      open.push(text);
    }
  }
  assert.deepEqual(loose, []);
});
