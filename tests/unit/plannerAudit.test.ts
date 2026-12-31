import assert from "node:assert/strict";
import { test } from "node:test";
import { block } from "../fixtures/plan.ts";
import { repeatTask } from "../../web/features/planner/repeatTask.ts";
import { withIds } from "../../web/shared/newId.ts";
import { inverseWeek } from "../../web/features/week/inverseWeek.ts";
import type { Rec } from "../../src/contracts/records.ts";

const task = block("once", "Rent", "2028-01-31", "09:00", {
  kind: undefined,
  status: "Done",
  timing: { minutes: 15, actual: 12 },
});
test("weekly, monthly and yearly copies keep the initial calendar anchor and retry IDs", () => {
  const ids = {};
  const dates = (unit: "Weekly" | "Monthly" | "Yearly", date = task.date) => {
    const rows = repeatTask({ ...task, date }, unit, 3);
    assert.equal(new Set(rows.map((i) => i.id)).size, 3);
    assert.equal(rows[1].timing?.actual, undefined);
    assert.equal(rows[1].status, "Pending");
    return rows.map((i) => i.date);
  };
  assert.deepEqual(dates("Monthly"), [
    "2028-01-31",
    "2028-02-29",
    "2028-03-31",
  ]);
  assert.deepEqual(dates("Weekly"), ["2028-01-31", "2028-02-07", "2028-02-14"]);
  assert.deepEqual(dates("Yearly", "2028-02-29"), [
    "2028-02-29",
    "2029-02-28",
    "2030-02-28",
  ]);
  const repeat = () => repeatTask(task, "Weekly", 5);
  let first: ReturnType<typeof repeat>;
  withIds(ids, () => {
    first = repeat();
  });
  withIds(ids, () => assert.deepEqual(repeat(), first));
});
test("undo restores moved entries and archives only the additions in a single mutation", () => {
  const fresh = block("new", "Study", "2028-01-31", "12:00");
  const link: Rec<"study"> = {
    kind: "study",
    id: "link",
    parent: "term",
    archived: false,
    body: { entry: fresh.id },
  };
  const undo = inverseWeek(
    [task],
    [fresh, { ...task, time: "12:00" }],
    [link],
    "2028-01-30",
  );
  assert.deepEqual(undo.items, [{ ...fresh, removed: "2028-01-30" }, task]);
  assert.deepEqual(undo.records, [{ ...link, archived: true }]);
});
