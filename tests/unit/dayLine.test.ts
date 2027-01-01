import assert from "node:assert/strict";
import { test } from "node:test";
import { dayLine } from "../../web/features/agenda/dayLine.ts";
import { block } from "../fixtures/plan.ts";

const on = "2026-03-18";
const at = (id: string, time: string, minutes?: number) => ({
  ...block(id, id, on, time),
  timing: minutes === undefined ? undefined : { minutes },
});

test("the day line spans whole hours and gives each entry its share", () => {
  const line = dayLine([at("b", "08:30", 90), at("a", "06:00", 60)])!;
  assert.deepEqual(
    line.bars.map((b) => [b.item.id, b.left, b.width, b.lane]),
    [
      ["a", 0, 25, 0],
      ["b", 62.5, 37.5, 0],
    ],
  );
  assert.deepEqual(
    line.hours.map((h) => h.hour),
    [6, 7, 8, 9, 10],
  );
});

test("entries at the same time never cover each other", () => {
  const line = dayLine([
    at("a", "09:00", 60),
    at("b", "09:30", 60),
    at("c", "10:00", 30),
  ])!;
  assert.equal(line.lanes, 2);
  assert.deepEqual(
    line.bars.map((b) => b.lane),
    [0, 1, 0],
  );
});

test("a day without times has no line, and midnight ends it", () => {
  assert.equal(dayLine([at("a", "")]), undefined);
  const late = dayLine([at("a", "23:00", 180)])!;
  assert.deepEqual([late.bars[0].left, late.bars[0].width], [0, 100]);
  // No length is not no time.
  assert.equal(dayLine([at("a", "23:00")])!.bars[0].width, 50);
});

test("the time shows only while it is on the line", () => {
  const items = [at("a", "06:00", 60), at("b", "09:00", 60)];
  assert.equal(dayLine(items, "08:00")!.now, 50);
  assert.equal(dayLine(items, "05:00")!.now, undefined);
  assert.equal(dayLine(items, "22:00")!.now, undefined);
  assert.equal(dayLine(items)!.now, undefined);
});
