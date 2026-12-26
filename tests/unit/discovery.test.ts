import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";

// The test commands look for *.test.ts in three folders. A test anywhere else
// is skipped without a word, and the run still passes.
test("every file with tests is in a place that a command looks at", () => {
  const files = readdirSync("tests", { recursive: true, encoding: "utf8" }).map(
    (file) => file.replaceAll("\\", "/"),
  );
  const found = /^(unit|integration|e2e)\/.*\.test\.ts$/;
  const missed = files.filter(
    (file) =>
      file.endsWith(".ts") &&
      !found.test(file) &&
      /^test\(/m.test(readFileSync("tests/" + file, "utf8")),
  );
  assert.deepEqual(missed, []);
  const { scripts } = JSON.parse(readFileSync("package.json", "utf8"));
  for (const kind of ["unit", "integration", "e2e"]) {
    assert(files.some((file) => file.startsWith(kind) && found.test(file)));
    assert(
      scripts["test:" + kind].endsWith(
        `node --test "tests/${kind}/**/*.test.ts"`,
      ),
    );
  }
});
