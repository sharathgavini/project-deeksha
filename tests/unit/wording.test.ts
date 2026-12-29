import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";

// Owner rule: a missing value is told in words. See "No em dashes" in SCOPE.md.
test("no text of the app or its documents has an em dash", () => {
  const files = ["web", "src", "docs"]
    .flatMap((root) =>
      readdirSync(root, { recursive: true, encoding: "utf8" }).map(
        (name) => root + "/" + name.replaceAll("\\", "/"),
      ),
    )
    .filter(
      (name) =>
        /\.(tsx?|css|html|md)$/.test(name) && !name.startsWith("web/dist/"),
    )
    .concat("SCOPE.md", "CHECKPOINT.md", "README.md");
  assert.ok(files.length > 100);
  assert.deepEqual(
    files.filter((name) =>
      /\u2014|&mdash;|&#8212;|\\u2014/.test(readFileSync(name, "utf8")),
    ),
    [],
  );
});
