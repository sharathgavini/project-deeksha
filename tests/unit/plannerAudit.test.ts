import assert from "node:assert/strict";
import { test } from "node:test";
import { block } from "../fixtures/plan.ts";
import {
  contentsOf,
  copiesOf,
  laterOf,
  repeatDates,
  repeated,
  type Frequency,
} from "../../web/features/planner/repeatTask.ts";
import { lengthText, minutesBetween } from "../../web/shared/spans.ts";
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
    const first = { ...task, date };
    const days = repeatDates(date, unit, []).slice(0, 3);
    const rows = [first, ...copiesOf(first, days, [])];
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
  const repeat = () =>
    copiesOf(task, repeatDates(task.date, "Weekly", [], "2028-02-28"), []);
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

test("a block repeats on chosen days, without what is there, and takes its contents along", () => {
  // A Monday.
  const first = block("bad", "Badminton", "2027-01-04", "05:00", {
    status: "Done",
  });
  const on = (frequency: Frequency, days: number[], until: string) =>
    repeatDates(first.date, frequency, days, until);
  assert.deepEqual(on("Every day", [], "2027-01-06"), [
    "2027-01-04",
    "2027-01-05",
    "2027-01-06",
  ]);
  const days = on("Chosen days", [0, 2, 4], "2027-01-13");
  assert.deepEqual(days, [
    "2027-01-04",
    "2027-01-06",
    "2027-01-08",
    "2027-01-11",
    "2027-01-13",
  ]);
  assert.equal(on("Every day", [], "2029-01-01").length, 90);
  assert.deepEqual(on("Once", [], ""), [first.date]);
  const there = { ...first, id: "there", date: "2027-01-08" };
  const removed = { ...first, id: "gone", date: "2027-01-11", removed: "x" };
  const copies = copiesOf(first, days, [first, there, removed]);
  assert.deepEqual(
    copies.map((i) => [i.date, i.status, i.kind]),
    ["2027-01-06", "2027-01-11", "2027-01-13"].map((d) => [
      d,
      "Pending",
      "block",
    ]),
  );
  const plan = {
    ...{ kind: "plan", id: "plan", parent: null, archived: false },
    body: {
      ...{ entry: first.id, day: first.date, title: "Drills" },
      ...{ objective: "", steps: [] },
    },
  } as Rec<"plan">;
  const made = contentsOf(copies, first, [], [plan]);
  assert.deepEqual(
    made.map((r) => r.kind === "plan" && [r.body.entry, r.body.day]),
    copies.map((i) => [i.id, i.date]),
  );
  assert.equal(new Set(made.map((r) => r.id)).size, 3);
  // A workout that this save takes out is not copied.
  const out = [{ ...plan, archived: true }];
  assert.deepEqual(contentsOf(copies, first, out, [plan]), []);
  // Only later ones that are still to do go together.
  const [one, two, three] = copies;
  assert.deepEqual(
    laterOf(one, [first, one, two, { ...three, status: "Done" }]),
    [two],
  );
});

test("the weekday of a block itself can be left out of its repeat", () => {
  // A Monday, without Mondays.
  const monday = block("bad", "Badminton", "2027-01-04", "05:00");
  const days = repeatDates(monday.date, "Chosen days", [2, 4], "2027-01-14");
  assert.deepEqual(days, ["2027-01-06", "2027-01-08", "2027-01-13"]);
  const dates = (r: ReturnType<typeof repeated>) => [
    r.first.date,
    ...r.more.map((i) => i.date),
  ];
  const moved = repeated(monday, days, [monday]);
  assert.equal(moved.first.id, "bad");
  assert.deepEqual(dates(moved), days);
  // Worked out again from where it went, it is the same.
  assert.deepEqual(
    dates(
      repeated(
        moved.first,
        repeatDates(moved.first.date, "Chosen days", [2, 4], "2027-01-14"),
        [monday],
      ),
    ),
    days,
  );
  // Not onto one that is there.
  const there = { ...monday, id: "there", date: "2027-01-06" };
  assert.deepEqual(dates(repeated(monday, days, [monday, there])), [
    "2027-01-08",
    "2027-01-13",
  ]);
  // What is done stays, and a repeat without any day has none.
  const done = { ...monday, status: "Done" as const };
  assert.deepEqual(dates(repeated(done, days, [done])), [
    "2027-01-04",
    ...days,
  ]);
  assert.deepEqual(repeatDates(monday.date, "Chosen days", []), []);
});

test("an end is turned into a length, also past midnight", () => {
  assert.equal(minutesBetween("05:00", "06:15"), 75);
  assert.equal(minutesBetween("21:30", "05:00"), 450);
  assert.equal(minutesBetween("05:00", "05:00"), 1440);
  assert.equal(lengthText("05:00", 75), "1 h 15 min");
  assert.equal(lengthText("21:30", 450), "7 h 30 min, ends the next day");
  assert.equal(lengthText("22:00", 120), "2 h");
  assert.equal(lengthText("", 45), "45 min");
});
