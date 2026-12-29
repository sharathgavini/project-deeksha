import assert from "node:assert/strict";
import { test } from "node:test";
import { progressChecks } from "../../src/contracts/progress.ts";
import {
  compareBody,
  reading,
  weeklyBlocks,
} from "../../web/features/progress/body.ts";
test("measurements preserve old check-ins, convert before subtraction and leave absent pairs blank", () => {
  const first = {
    day: "2026-10-02",
    kg: 80,
    life: null,
    foodComplete: false,
    dayType: "",
  };
  const next = { ...first, day: "2026-10-16", kg: 78 };
  const tape = {
    unit: "in" as const,
    waist: 30,
    chest: null,
    hip: null,
    arm: null,
    thigh: null,
  };
  assert.ok(progressChecks.checkin(first));
  assert.ok(progressChecks.checkin({ ...first, tape }));
  for (const waist of [0, -1, Infinity, "30"])
    assert.ok(!progressChecks.checkin({ ...first, tape: { ...tape, waist } }));
  const a = { ...first, tape },
    b = { ...next, tape: { ...tape, unit: "cm" as const, waist: 77.2 } };
  assert.equal(reading(a, "waist"), 76.2);
  assert.equal(compareBody(a, b, "waist"), 1);
  assert.equal(compareBody(a, b, "kg"), -2);
  assert.equal(compareBody(a, b, "arm"), null);
  assert.equal(compareBody(undefined, b, "kg"), null);
});
test("weekly reminders skip existing dates without changing them", () => {
  const first = weeklyBlocks([], "2026-12-28", "08:15", 2);
  assert.deepEqual(
    first.map((i) => i.date),
    ["2026-12-28", "2027-01-04"],
  );
  assert.equal(weeklyBlocks(first, "2026-12-28", "09:15", 3).length, 1);
});
