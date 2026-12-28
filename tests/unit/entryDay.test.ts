import assert from "node:assert/strict";
import { test } from "node:test";
import type { Item } from "../../src/contracts/plan.ts";
import { entryList, newEntry } from "../../web/features/agenda/entryList.ts";
import { needsDay, onDate } from "../../web/features/planner/schedule.ts";
import { day } from "../../web/shared/dates.ts";

const idea: Item = {
  ...{ id: "a", title: "Idea", note: "Keep", status: "Pending" },
  ...{ date: "", time: "", area: "Life" },
};

test("a new entry starts with the day on screen, and in the Inbox with none", () => {
  for (const view of ["Today", "Planner"])
    assert.equal(newEntry(view, "2026-03-20").date, "2026-03-20");
  assert.equal(newEntry("Inbox", "2026-03-20").date, "");
});

test("only an open entry without a day needs one", () => {
  assert(needsDay(idea));
  assert(!needsDay({ ...idea, status: "Done" }));
  assert(!needsDay({ ...idea, date: "2026-03-20" }));
});

test("a day changes nothing else, and today lists it without a time", () => {
  const dated = onDate(idea, day());
  assert.deepEqual(dated, { ...idea, date: day() });
  const { visible } = entryList([dated], [], {
    ...{ view: "Today", date: day(), search: "" },
  });
  assert.deepEqual(visible, [dated]);
  // A routine block that is moved by hand is an exception.
  assert.equal(onDate({ ...idea, kind: "routine" }, day()).kind, "custom");
});
