import assert from "node:assert/strict";
import { test } from "node:test";
import { sampleFood, sampleHome } from "../../scripts/sample.ts";
import {
  validShared,
  type Home,
  type Shared,
} from "../../src/contracts/household.ts";
import { validChanges, type Rec } from "../../src/contracts/records.ts";
import {
  covered,
  groceries,
  needText,
} from "../../web/features/household/groceryLines.ts";
import { cooked, mealsFor } from "../../web/features/household/meals.ts";
import {
  confirmTick,
  dropTick,
  withPendingTicks,
  type PendingTicks,
} from "../../web/features/household/pendingTicks.ts";
import {
  copyWeek,
  fillFrom,
  templateOf,
} from "../../web/features/household/weekTemplates.ts";
import { dayFood, logsOf } from "../../web/features/nutrition/intake.ts";
import { dish, food, home, milk, oats, week } from "../fixtures/household.ts";

const today = "2026-12-26";

test("groceries add up both portions once and join only units that fit", () => {
  const plan = [
    dish("porridge", week, [oats, milk, food("Salt", null, "tsp")]),
    // For four, eaten as one and a half and half.
    dish(
      "bake",
      "2026-12-30",
      [
        food(" oats ", 0.4, "kg"),
        food("Milk", 1, "cup"),
        food("Oil", 2, "tbsp"),
        food("Oil", 3, "tsp"),
        food("Salt", 1, "tsp"),
      ],
      { servings: 4, portions: { 1: 1.5, 2: 0.5 } },
    ),
    dish("next week", "2027-01-04", [oats]),
    dish("removed", week, [oats], {}, true),
  ];
  const list = groceries(home(plan), week);
  assert.deepEqual(
    list.map((l) => [l.name, needText(l)]),
    [
      ["Milk", "400 ml"],
      ["Milk", "0.5 cup"],
      ["Oats", "300 g"],
      ["Oil", "1.5 tbsp"],
      ["Salt", "0.5 tsp, and more without a quantity"],
    ],
  );
  assert.deepEqual(list[2].dishes, ["porridge", "bake"]);
  // The same for either person, and nobody's portion counts twice.
  assert.deepEqual(groceries(home(plan, 2), week), list);
  // Someone who left no longer adds to the list.
  const alone = { ...home(plan), members: [{ id: 1, name: "asha" }] };
  assert.equal(needText(groceries(alone, week)[2]), "200 g");
  assert.deepEqual(groceries(home([plan[2]]), week), []);
});

test("swapping one meal changes only its own ingredients", () => {
  const plan = [
    dish("porridge", week, [oats, milk]),
    dish("soup", "2026-12-29", [food("Lentils", 100, "g")]),
  ];
  const before = groceries(home(plan), week);
  const swapped = [
    plan[0],
    { ...plan[1], archived: true },
    dish("curry", "2026-12-29", [food("Chickpeas", 120, "g"), oats]),
  ];
  const after = groceries(home(swapped), week);
  const need = (list: typeof after, name: string) =>
    list.filter((l) => l.name === name).map(needText);
  assert.deepEqual(need(before, "Oats"), ["100 g"]);
  assert.deepEqual(need(after, "Oats"), ["200 g"]);
  assert.deepEqual(need(after, "Lentils"), []);
  assert.deepEqual(need(after, "Chickpeas"), ["240 g"]);
  assert.deepEqual(need(after, "Milk"), need(before, "Milk"));
  // What was bought covers the old amount, so the line opens for the rest.
  const bought = before.find((l) => l.name === "Oats")!;
  const tick = { week, done: true, quantity: 100, unknown: 0 };
  assert(covered(bought, tick));
  assert(
    !covered(
      after.find((l) => l.name === "Oats")!,
      tick,
    ),
  );
  assert(!covered(bought, { ...tick, done: false }));
  assert(!covered(bought, undefined));
  // An amount nobody gave is not covered by an earlier tick of a known one.
  assert(!covered({ ...bought, unknown: 1 }, tick));
});

test("a tap shows until the server state includes it, then that state wins", () => {
  const line = week + "|ml|milk";
  const mark = (done: boolean): Shared<"tick"> => ({
    kind: "tick",
    id: line,
    archived: false,
    body: { week, done, quantity: 100, unknown: 0 },
  });
  const server = (ticks: number, done: boolean) => ({
    ...home([mark(done)]),
    ticks,
  });
  const tapped = (tapNumber: number, done: boolean): PendingTicks => ({
    [line]: { household: 7, tapNumber, mark: mark(done) },
  });
  const shows = (at: Home, pending: PendingTicks) =>
    (withPendingTicks(at, pending).shared[0] as Shared<"tick">).body.done;
  const waiting = tapped(1, true);
  assert.equal(shows(server(4, false), waiting), true);
  const saved = confirmTick(waiting, line, 1, 5);
  // An older state lacks the tap. A newer one has the partner's change to it.
  assert.equal(shows(server(4, false), saved), true);
  assert.equal(shows(server(6, false), waiting), true);
  assert.equal(shows(server(6, false), saved), false);
  // A late answer to an earlier tap, good or bad, leaves the newer one pending.
  const newer = tapped(2, true);
  assert.equal(confirmTick(newer, line, 1, 5), newer);
  assert.equal(dropTick(newer, line, 1), newer);
  assert.equal(shows(server(6, false), newer), true);
  assert.equal(shows(server(6, false), dropTick(newer, line, 2)), false);
  // Taps never carry over into another household.
  assert.equal(shows({ ...server(0, false), id: 8 }, saved), false);
});

test("each person sees their own portion and keeps a private log", () => {
  const curry = dish("curry", week, [food("Chickpeas", 240, "g", 400), milk], {
    servings: 2,
    portions: { 1: 1.5, 2: 0.5 },
  });
  const both = home([curry]);
  assert.deepEqual(
    cooked(curry.body, both).map((i) => i.quantity),
    [240, 200],
  );
  const [mine] = mealsFor(both);
  const [theirs] = mealsFor({ ...both, me: 2 });
  assert.deepEqual(
    [mine.body.portions, mine.body.items[0].quantity, mine.body.items[0].kcal],
    [1.5, 180, 300],
  );
  assert.equal(theirs.body.items[0].quantity, 60);
  const day = dayFood([], week, [mine]);
  assert.deepEqual(day.planned.kcal, { value: 393, missing: 0 });
  assert.equal(day.planned.protein.missing, 2);
  // Skipping a meal takes it off that person's plan, not off the other's.
  const away = dish("curry", week, [oats], { portions: { 1: 0, 2: 1 } });
  assert.deepEqual(mealsFor(home([away])), []);
  assert.equal(mealsFor(home([away], 2)).length, 1);
  // The log is an ordinary private record that points at the shared meal.
  const log = {
    kind: "food",
    id: "log",
    parent: null,
    archived: false,
    body: {
      day: week,
      time: "",
      slot: "Dinner",
      title: "curry",
      portions: 1.5,
      items: mine.body.items,
      note: "",
      origin: "plan",
      dish: "curry",
    },
  } as Rec<"food">;
  assert(validChanges([log]));
  assert.deepEqual(logsOf([log], mine.id, week), [log]);
  assert.equal(dayFood([log], week, [mine]).eaten.kcal.value, 393);
  // A moved meal starts unlogged on its new day, and the log stays as it was.
  assert.deepEqual(logsOf([log], mine.id, "2026-12-29"), []);
  assert.equal(dayFood([log], week).eaten.kcal.value, 393);
  // Private meals keep every log of them, on whichever day it was eaten.
  const own = { ...log, parent: "own", body: { ...log.body, dish: undefined } };
  assert.deepEqual(logsOf([own], "own", "2026-12-29"), [own]);
});

test("copying a week or a template fills free slots and leaves the past alone", () => {
  const shared = [
    dish("mon", "2026-12-21", [oats]),
    dish("sat", "2026-12-26", [milk], { slot: "Lunch" }),
    dish("gone", "2026-12-22", [oats], {}, true),
    dish("kept", week, [milk]),
  ];
  const kept = structuredClone(shared);
  const next = copyWeek(home(shared), "2026-12-21", week, today);
  assert.deepEqual(
    next.add.map((d) => [d.body.title, d.body.day, d.body.slot]),
    [["sat", "2027-01-02", "Lunch"]],
  );
  assert.deepEqual([next.taken, next.past], [1, 0]);
  assert(!shared.some((d) => d.id === next.add[0].id));
  // Doing it again adds nothing, so nothing is bought twice.
  const again = copyWeek(
    home([...shared, ...next.add]),
    "2026-12-21",
    week,
    today,
  );
  assert.equal(again.add.length, 0);
  // Days already over are never filled.
  const late = copyWeek(home(shared), "2026-12-21", week, "2027-01-03");
  assert.deepEqual([late.add.length, late.past], [0, 2]);
  const template = templateOf(home(shared), "2026-12-21", 7, "Normal week");
  assert(validShared([template]));
  assert.deepEqual(
    template.body.dishes.map((d) => d.offset),
    [0, 5],
  );
  assert.equal(fillFrom(home([]), template.body, week, today).add.length, 2);
  // Saving under the same name replaces that template.
  const stored = home([...shared, template]);
  assert.equal(
    templateOf(stored, "2026-12-26", 1, "normal week").id,
    template.id,
  );
  const ride = templateOf(stored, "2026-12-26", 1, "Long ride day");
  assert.notEqual(ride.id, template.id);
  assert.equal(
    fillFrom(home([]), ride.body, "2027-01-01", today).add[0].body.day,
    "2027-01-01",
  );
  assert.deepEqual(shared, kept);
});

test("shared records hold only what a shared meal needs", () => {
  const good = dish("d", week, [oats]);
  assert(validShared([good]));
  // A name is enough.
  assert(validShared([dish("e", week, [])]));
  const body = (patch: object) => [
    { ...good, body: { ...good.body, ...patch } },
  ];
  for (const bad of [
    [],
    [good, good],
    [{ ...good, author: 2 }],
    [{ ...good, kind: "food" }],
    [{ ...good, kind: "tick" }],
    body({ portions: {} }),
    body({ portions: { 1: 0 } }),
    body({ portions: { asha: 1 } }),
    body({ portions: { 1: -1 } }),
    body({ servings: 0 }),
    body({ link: "javascript:alert(1)" }),
    body({ eaten: true }),
    body({ day: "2026-02-30" }),
  ])
    assert(!validShared(bad), JSON.stringify(bad).slice(0, 200));
});

test("the synthetic household is valid and matches the food logged", () => {
  const { shared, log } = sampleHome(today, 1, 2);
  assert(validShared(shared));
  assert(validChanges([log]));
  const both = home(shared);
  const mine = sampleFood(today);
  const meals = mealsFor(both);
  // Shared dinners stand in for private ones, so no day has two.
  for (const m of meals)
    assert(
      !mine.some(
        (r) =>
          r.kind === "meal" &&
          r.body.day === m.body.day &&
          r.body.slot === m.body.slot,
      ),
    );
  const pointers = mine.flatMap((r) =>
    r.kind === "food" && r.body.dish ? [r.body.dish] : [],
  );
  assert(
    pointers.length && pointers.every((p) => meals.some((m) => m.id === p)),
  );
  assert(groceries(both, week).some((l) => l.unknown));
});

test("copied meals and templates only carry portions for current members", () => {
  const previous = home([
    dish("shared", week, [oats]),
    dish("former", week, [oats], { portions: { 2: 1 } }),
  ]);
  const solo = { ...previous, members: previous.members.slice(0, 1) };
  const destination = "2027-01-04";
  const template = templateOf(solo, week, 7, "Solo");
  assert.deepEqual(
    template.body.dishes.map((d) => d.portions),
    [{ 1: 1 }],
  );
  for (const result of [
    copyWeek(solo, week, destination, week),
    fillFrom(
      solo,
      templateOf(previous, week, 7, "Both").body,
      destination,
      week,
    ),
  ]) {
    assert.deepEqual(
      result.add.map((d) => d.body.portions),
      [{ 1: 1 }],
    );
  }
});
