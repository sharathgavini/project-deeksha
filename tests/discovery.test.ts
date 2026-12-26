import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";

// npm test finds tests/**/*.test.ts. A file with another name is skipped
// without a word, and the run still passes.
test("every file with tests has a name that npm test finds", () => {
  const files = readdirSync("tests", { recursive: true, encoding: "utf8" });
  const missed = files.filter(
    (file) =>
      file.endsWith(".ts") &&
      !file.endsWith(".test.ts") &&
      readFileSync("tests/" + file, "utf8").includes('"node:test"'),
  );
  assert.deepEqual(missed, []);
  assert(files.some((file) => /[\\/].+\.test\.ts$/.test(file)));
  const { scripts } = JSON.parse(readFileSync("package.json", "utf8"));
  assert.equal(scripts.test, 'node --test "tests/**/*.test.ts"');
});
