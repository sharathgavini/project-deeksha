import assert from "node:assert/strict";
import { test } from "node:test";
import { templates } from "../../src/contracts/plan.ts";
import {
  adjust,
  defaults,
  routine,
} from "../../web/features/planner/schedule.ts";
import { endTime } from "../../web/shared/spans.ts";

test("regenerating a workday preserves a manual move and a completed log", () => {
  const date = "2026-12-25";
  const first = routine(date, "Normal");
  const moved = { ...first[0], date: "2026-12-26", time: "08:15" };
  const done = {
    ...first[1],
    status: "Done" as const,
    note: "Completed early",
  };
  const regenerated = routine(date, "Minimum", [moved, done]);
  assert.equal(regenerated.length, first.length);
  assert.deepEqual(
    regenerated.filter((i) => i.id === moved.id),
    [moved],
  );
  assert.deepEqual(
    regenerated.filter((i) => i.id === done.id),
    [done],
  );
  assert.deepEqual(routine(date, "Minimum", regenerated), regenerated);
  assert(regenerated.some((i) => i.title === "Study · 20 min"));
  assert(regenerated.some((i) => i.title === "Revision · 5 min"));
});
test("templates keep stable keys, reduced durations and explicit exceptions", () => {
  const date = "2026-12-25";
  const slots = defaults("Work");
  const first = routine(date, "Normal");
  assert(!first.some((i) => i.title.startsWith("Office")));
  assert.equal(endTime(first[1].time, first[1].timing!.minutes), "10:30");
  for (const name of templates) {
    const rows = defaults(name);
    const generated = routine(date, "Normal", [], rows);
    assert.equal(routine(date, "Normal", generated, rows.reverse()), generated);
  }
  const edited = slots.map((s) =>
    s.title === "Study" ? { ...s, title: "Reading", minutes: 45 } : s,
  );
  const reading = routine(date, "Normal", [], edited).find(
    (i) => i.title === "Reading · 45 min",
  )!;
  assert.equal(adjust(reading, "Minimum").title, "Reading · 20 min");
  const optional = adjust(reading, "Recovery");
  assert(optional.timing?.optional);
  assert.deepEqual(adjust(optional, "Normal"), reading);
  const moved = { ...reading, date: "2026-12-27", kind: "custom" as const };
  for (const item of [
    moved,
    { ...reading, status: "Done" as const },
    { ...reading, status: "Skipped" as const },
    { ...reading, kind: "block" as const },
    first[0],
    first[1],
    ...first.filter((i) =>
      ["Sleep", "Family time", "Rehab as prescribed"].includes(i.title),
    ),
  ]) {
    assert.equal(adjust(item, "Minimum"), item);
  }
  assert.equal(routine(date, "Normal", first, edited), first);
});
