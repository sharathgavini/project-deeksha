import assert from "node:assert/strict";
import { test } from "node:test";
import type { Item } from "../../src/contracts/plan.ts";
import { entryList, newEntry } from "../../web/features/agenda/entryList.ts";
import { offToday, onToday } from "../../web/features/planner/schedule.ts";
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

test("an open entry of any other day can come to today", () => {
  for (const date of ["", "2020-03-20", "2099-03-20"])
    assert(offToday({ ...idea, date }));
  assert(!offToday({ ...idea, date: day() }));
  for (const status of ["Done", "Skipped"] as const)
    assert(!offToday({ ...idea, status }));
});

test("coming to today changes nothing but the day", () => {
  const dated = onToday(idea);
  assert.deepEqual(dated, { ...idea, date: day() });
  const { visible } = entryList([dated], [], {
    ...{ view: "Today", date: day(), search: "" },
  });
  assert.deepEqual(visible, [dated]);
  const later = { ...idea, date: "2099-03-20", time: "18:15" };
  assert.deepEqual(onToday(later), { ...later, date: day() });
});

test("coming to today sorts the Inbox and makes a routine an exception", () => {
  assert.equal(onToday({ ...idea, area: "Inbox" }).area, "Planner");
  assert.equal(onToday({ ...idea, kind: "routine" }).kind, "custom");
});
