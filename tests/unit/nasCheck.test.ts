import assert from "node:assert/strict";
import { test } from "node:test";
import { checkNas } from "../../scripts/nas-check.ts";

test("NAS rehearsal refuses restarts, OOMs and changed container limits", () => {
  function inspect(app: string) {
    return checkNas(
      (command, ...args) => {
        if (command === "inspect") {
          return args.at(-1) === "app"
            ? app
            : "402653184 500000000 0 false local";
        }
        return args.at(-1) ?? "";
      },
      () => {},
    );
  }
  assert.equal(inspect("268435456 500000000 0 false local"), true);
  for (const value of [
    "268435456 500000000 1 false local",
    "268435456 500000000 0 true local",
    "536870912 500000000 0 false local",
    "268435456 1000000000 0 false local",
    "268435456 500000000 0 false json-file",
  ])
    assert.equal(inspect(value), false, value);
});
