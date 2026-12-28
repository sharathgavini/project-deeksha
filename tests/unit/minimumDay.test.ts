import assert from "node:assert/strict";
import { test } from "node:test";
import type { Item } from "../../src/contracts/plan.ts";
import { minimumDay } from "../../web/features/agenda/entryList.ts";

const entry = (status: Item["status"], kind?: Item["kind"]): Item => ({
  id: status + kind,
  title: "Entry",
  note: "",
  date: "2026-03-18",
  time: "",
  area: "Health",
  status,
  kind,
});

test("a Minimum day is complete when every block is done or skipped", () => {
  const done = entry("Done", "routine");
  const skipped = entry("Skipped", "block");
  assert.deepEqual(minimumDay([done, skipped, entry("Pending")]), {
    complete: true,
    skipped: 1,
  });
  assert(minimumDay([skipped]).complete);
  assert(!minimumDay([done, entry("Pending", "block")]).complete);
  // A day with no blocks is not complete, whatever else was done on it.
  assert(!minimumDay([]).complete);
  assert(!minimumDay([entry("Done")]).complete);
});

// A routine block that was moved or edited is kept as a custom one.
test("a moved block still counts on a Minimum day", () => {
  const done = entry("Done", "routine");
  assert(!minimumDay([done, entry("Pending", "custom")]).complete);
  assert.deepEqual(minimumDay([entry("Skipped", "custom")]), {
    complete: true,
    skipped: 1,
  });
});
