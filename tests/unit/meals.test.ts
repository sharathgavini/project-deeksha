import assert from "node:assert/strict";
import { test } from "node:test";
import { validShared, type Shared } from "../../src/contracts/household.ts";
import { firstMeals, mealOf, placed } from "../../src/contracts/meals.ts";
import type { Rec } from "../../src/contracts/records.ts";
import { copyWeek } from "../../web/features/household/weekTemplates.ts";
import {
  mealName,
  mealTypes,
  mealsUsed,
  offeredMeals,
  suggestedMeal,
} from "../../web/shared/meals.ts";
import { dish, home, oats } from "../fixtures/household.ts";

const slot = (
  id: string,
  name: string,
  order: number,
  hidden = false,
): Shared<"slot"> => ({
  kind: "slot",
  id,
  archived: false,
  body: { name, order, hidden },
});
const times = (own: Record<string, string>): Rec => ({
  kind: "mealTimes",
  id: "meal-times",
  parent: null,
  archived: false,
  body: { times: own },
});

test("a day starts with six meals, and old records keep theirs", () => {
  assert.deepEqual(
    mealTypes(null).map((m) => m.name),
    [
      "Breakfast",
      "Mid-day snack",
      "Pre-workout",
      "Lunch",
      "Pre-dinner snack",
      "Dinner",
    ],
  );
  assert.deepEqual(
    (["Breakfast", "Lunch", "Dinner", "Snack"] as const).map((slot) =>
      mealName(null, { slot }),
    ),
    ["Breakfast", "Lunch", "Dinner", "Mid-day snack"],
  );
  // The app from before gets one of its four for every meal, and only what it
  // cannot tell needs the new field.
  assert.deepEqual(placed("lunch"), { slot: "Lunch" });
  assert.deepEqual(placed("midday"), { slot: "Snack" });
  assert.deepEqual(placed("predinner"), { slot: "Snack", meal: "predinner" });
  assert.deepEqual(placed("own-1"), { slot: "Snack", meal: "own-1" });
  for (const { id } of firstMeals) assert.equal(mealOf(placed(id)), id);
});

test("names, order and hiding never lose what was planned or logged", () => {
  const ours = home([
    slot("breakfast", "First bite", 9),
    slot("preworkout", "Pre-workout", 3, true),
    slot("own-1", "Night shake", 10),
  ]);
  assert.deepEqual(
    offeredMeals(ours).map((m) => m.name),
    [
      ...["Mid-day snack", "Lunch", "Pre-dinner snack"],
      ...["Dinner", "First bite", "Night shake"],
    ],
  );
  // A record keeps the hidden one it has.
  assert(offeredMeals(ours, "preworkout").some((m) => m.id === "preworkout"));
  assert.equal(mealName(ours, { slot: "Breakfast" }), "First bite");
  const used = mealsUsed(ours, [
    { slot: "Snack", meal: "gone-1" },
    { slot: "Breakfast" },
    { slot: "Snack", meal: "preworkout" },
    { slot: "Breakfast" },
  ]);
  assert.deepEqual(
    used.map((m) => m.name),
    ["Pre-workout", "First bite", "Other meal"],
  );
});

test("the meal whose time is nearest is suggested, by the person's own times", () => {
  const at = (now: string, records: Rec[] = [], ours = home([])) =>
    suggestedMeal(ours, records, now);
  assert.deepEqual(
    ["07:00", "10:45", "12:10", "14:00", "17:00", "21:00", "00:30"].map((t) =>
      at(t),
    ),
    [
      ...["breakfast", "midday", "preworkout", "lunch"],
      ...["predinner", "dinner", "dinner"],
    ],
  );
  const early = [times({ preworkout: "05:30", breakfast: "" })];
  assert.equal(at("06:00", early), "preworkout");
  assert.equal(at("09:00", early), "midday");
  const hidden = home([slot("dinner", "Dinner", 6, true)]);
  assert.equal(at("21:00", [], hidden), "predinner");
  const nothing = home(firstMeals.map((m) => slot(m.id, m.name, 1, true)));
  assert.equal(at("21:00", [], nothing), "dinner");
});

test("the server takes meals by ID and nothing else", () => {
  const eaten = dish("a", "2026-12-28", [oats], { meal: "predinner" });
  assert(validShared([eaten]));
  assert(!validShared([{ ...eaten, body: { ...eaten.body, meal: "a b" } }]));
  assert(validShared([slot("own-1", "Night shake", 7.5)]));
  for (const body of [
    { name: " ", order: 1, hidden: false },
    { name: "Shake", order: -1, hidden: false },
    { name: "Shake", order: 1, hidden: "no" },
    { name: "Shake", order: 1, hidden: false, time: "08:00" },
  ])
    assert(!validShared([{ ...slot("own-1", "Shake", 1), body }]));
  assert(!validShared([{ ...slot("own-1", "Shake", 1), kind: "tick" }]));
});

test("copying fills each of the six by itself", () => {
  const snack = (id: string, day: string, meal?: string) =>
    dish(id, day, [oats], { slot: "Snack", ...(meal && { meal }) });
  const plan = [
    snack("old", "2026-12-21"),
    snack("before", "2026-12-21", "predinner"),
    snack("now", "2026-12-28"),
  ];
  const { add, taken } = copyWeek(
    home(plan),
    "2026-12-21",
    "2026-12-28",
    "2026-12-28",
  );
  assert.deepEqual(
    add.map((d) => d.body.meal),
    ["predinner"],
  );
  assert.equal(taken, 1);
});
