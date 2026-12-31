import assert from "node:assert/strict";
import { test } from "node:test";
import {
  validShared,
  type Home,
  type Shared,
} from "../../src/contracts/household.ts";
import type { Rec } from "../../src/contracts/records.ts";
import { chosenFrom, fitsDay, vegFor } from "../../web/shared/vegDays.ts";
import { inWeek, skipped } from "../../web/features/household/meals.ts";
import {
  ownRepeated,
  ownSkipped,
} from "../../web/features/household/ownMeals.ts";
import {
  copyWeek,
  fillFrom,
  templateOf,
} from "../../web/features/household/weekTemplates.ts";
import { dish, home, oats, week } from "../fixtures/household.ts";

const chosen = (id: number, days: number[], from = week): Shared => ({
  ...{ kind: "vegDays", id: String(id), archived: false },
  body: { sets: [{ from, days }] },
});
const days = (list: { body: { day: string } }[]) =>
  list.map((d) => d.body.day.slice(8)).sort();
const daily = (id: string, veg?: boolean): Shared => {
  const { day: from, ...body } = dish(id, week, [oats]).body;
  return {
    ...{ kind: "repeat", id, archived: false },
    body: {
      ...{ ...body, from, every: "day", n: 1, days: [], until: "", skip: [] },
      ...(veg !== undefined && { veg }),
    },
  };
};
const names = (of: Home, date: string, only?: number) =>
  vegFor(of, date, only).map((m) => m.name);

test("a day is vegetarian for the people who chose it, and past days stay", () => {
  // Monday for one, Monday and Saturday for the other.
  const both = home([chosen(1, [0]), chosen(2, [0, 5])]);
  assert.deepEqual(names(both, "2026-12-28"), ["asha", "ravi"]);
  assert.deepEqual(names(both, "2027-01-02"), ["ravi"]);
  assert.deepEqual(names(both, "2027-01-02", 1), []);
  assert.deepEqual(names(both, "2026-12-29"), []);
  // Not before it was chosen.
  assert.deepEqual(names(both, "2026-12-21"), []);
  const first = chosenFrom([], [5, 0], "2026-12-28");
  assert.deepEqual(first, [{ from: "2026-12-28", days: [0, 5] }]);
  assert.deepEqual(chosenFrom(first, [1], "2026-12-28"), [
    { from: "2026-12-28", days: [1] },
  ]);
  assert.deepEqual(chosenFrom(first, [1], "2027-01-01"), [
    ...first,
    { from: "2027-01-01", days: [1] },
  ]);
  assert.deepEqual(chosenFrom(first, [0, 5], "2027-01-01"), first);
  // Unknown is not vegetarian.
  assert(fitsDay(both, { veg: true }, "2026-12-28"));
  assert(!fitsDay(both, {}, "2026-12-28"));
  assert(!fitsDay(both, { veg: false }, "2026-12-28"));
  assert(fitsDay(both, {}, "2026-12-29"));
});

test("a repeat skips vegetarian days unless it is marked", () => {
  const both = home([
    chosen(1, [0]),
    chosen(2, [5]),
    daily("green", true),
    daily("curry", false),
    daily("tea"),
  ]);
  const plan = inWeek(both, week);
  const of = (title: string) =>
    days(plan.filter((d) => d.body.title === title));
  assert.equal(of("green").length, 7);
  for (const title of ["curry", "tea"])
    assert.deepEqual(of(title), ["01", "03", "29", "30", "31"]);
  assert.deepEqual(days(skipped(both, week, "2027-01-03")), [
    "02",
    "02",
    "28",
    "28",
  ]);
  // One put there by hand stays.
  const byHand = home([...both.shared, dish("tea-2026-12-28", week, [oats])]);
  assert.equal(
    inWeek(byHand, week).filter((d) => d.body.day === week).length,
    2,
  );

  // A private one follows only the own days.
  const mine: Rec<"mealRepeat"> = {
    ...{ kind: "mealRepeat", id: "nuts", parent: null, archived: false },
    body: {
      ...{ time: "", slot: "Dinner", title: "Nuts", portions: 1, items: [] },
      ...{ note: "", steps: "", from: week, every: "day", n: 1, days: [] },
      ...{ until: "", skip: [] },
    },
  };
  assert.equal(ownRepeated(both, [mine], week, "2027-01-03").length, 6);
  assert.deepEqual(days(ownSkipped(both, [mine], week, "2027-01-03")), ["28"]);
  assert.equal(ownRepeated(null, [mine], week, "2027-01-03").length, 7);
});

test("copies and templates leave a vegetarian day vegetarian", () => {
  const both = home([
    chosen(2, [0]),
    dish("a", "2026-12-21", [oats], { title: "Curry" }),
    dish("b", "2026-12-21", [oats], { title: "Dal", slot: "Lunch", veg: true }),
    dish("c", "2026-12-22", [oats], { title: "Fish", veg: false }),
  ]);
  const copy = copyWeek(both, "2026-12-21", week, week);
  assert.deepEqual(
    copy.add.map((d) => d.body.title),
    ["Dal", "Fish"],
  );
  assert.deepEqual([copy.meat, copy.taken, copy.past], [1, 0, 0]);
  assert.equal(copy.add[0].body.veg, true);
  const saved = templateOf(
    both,
    "2026-12-21",
    7,
    "Usual",
  ) as Shared<"template">;
  const filled = fillFrom(both, saved.body, week, week);
  assert.deepEqual([filled.add.length, filled.meat], [2, 1]);
});

test("vegetarian days are weekdays, each set from its own day", () => {
  const of = (sets: unknown) => [
    { ...chosen(1, []), body: { sets } } as unknown,
  ];
  assert(validShared(of([])));
  assert(validShared(of([{ from: week, days: [0, 5] }])));
  for (const bad of [
    null,
    [{ from: week, days: [7] }],
    [{ from: week, days: [1, 1] }],
    [{ from: "soon", days: [] }],
    [{ from: week, days: [], who: 2 }],
    [
      { from: week, days: [] },
      { from: week, days: [1] },
    ],
  ])
    assert(!validShared(of(bad)), JSON.stringify(bad));
});
