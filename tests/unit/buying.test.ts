import assert from "node:assert/strict";
import { test } from "node:test";
import { validShared, type Shared } from "../../src/contracts/household.ts";
import type { Rec } from "../../src/contracts/records.ts";
import { toBuy, whenOf } from "../../web/features/household/buying.ts";
import {
  groceries,
  covered,
  tickId,
} from "../../web/features/household/groceryLines.ts";
import { looksMeaty, usualWhen } from "../../web/shared/ingredients.ts";
import { dish, food, home } from "../fixtures/household.ts";

const chicken = (g: number) => food("Chicken", g, "g");
const egg = (n: number) => food("Eggs", n, "piece");
// 2026-12-27 is a Sunday, and the week after it ends on 3 January.
const [sunday, monday, tuesday, friday] = [
  "2026-12-27",
  "2026-12-28",
  "2026-12-29",
  "2027-01-01",
];
const texts = (shared: Shared[], date: string, today = date, own: Rec[] = []) =>
  toBuy(home(shared), own, date, today)
    .filter((n) => !n.done)
    .map((n) => [n.line.name, n.quantity, n.own ? "me" : "both"]);
const tick = (id: string, quantity: number | null): Shared<"tick"> => ({
  ...{ kind: "tick", id, archived: false },
  body: {
    week: id.slice(0, 10),
    done: quantity !== null,
    quantity,
    unknown: 0,
  },
});
const repeat = (id: string, body: object): Shared<"repeat"> => {
  const { day: _, ...rest } = dish(id, monday, [chicken(100)]).body;
  return {
    ...{ kind: "repeat", id, archived: false },
    body: {
      ...{ ...rest, from: monday, every: "day", n: 1, days: [] },
      ...{ until: "", skip: [], ...body },
    },
  } as Shared<"repeat">;
};

test("a name tells when something is usually bought, and what is not vegetarian", () => {
  for (const name of ["Chicken", "fish fillet", "Prawns", "mutton keema"])
    assert.deepEqual([usualWhen(name), looksMeaty(name)], ["day", true], name);
  for (const name of ["Eggs", "egg", "Boiled eggs"])
    assert.deepEqual([usualWhen(name), looksMeaty(name)], ["sunday", true]);
  for (const name of ["Eggplant", "Rice", "Hamster food", "Eggless cake", ""])
    assert.deepEqual(
      [usualWhen(name), looksMeaty(name)],
      ["none", false],
      name,
    );
  assert.equal(usualWhen("Chicken stock"), "none");
  assert.equal(usualWhen("Frozen fish"), "none");
});

test("chicken shows on its day, eggs on the Sunday before, over the new year", () => {
  const plan = [
    dish("curry", tuesday, [chicken(250)]),
    dish("omelette", tuesday, [egg(2)]),
    dish("bhurji", friday, [egg(3), food("Onion", 1, "piece")]),
  ];
  // Both portions, added up over the week.
  assert.deepEqual(texts(plan, sunday), [["Eggs", 10, "both"]]);
  assert.deepEqual(texts(plan, tuesday), [
    ["Chicken", 500, "both"],
    ["Eggs", 10, "both"],
  ]);
  // Seen ahead, a day shows only what belongs to it.
  assert.deepEqual(texts(plan, tuesday, sunday), [["Chicken", 500, "both"]]);
  assert.deepEqual(texts(plan, monday, sunday), []);
  // Nothing for days that are over.
  assert.deepEqual(texts(plan, sunday, monday), []);
  // The last eggs were on Friday, 1 January.
  assert.deepEqual(texts(plan, friday), [["Eggs", 6, "both"]]);
  assert.deepEqual(texts(plan, "2027-01-02"), []);
  // The Sunday that ends this week is the one before the next.
  assert.deepEqual(
    texts([dish("cake", "2027-01-05", [egg(1)])], "2027-01-03"),
    [["Eggs", 2, "both"]],
  );
});

test("a change, a removal and a vegetarian day leave nothing behind", () => {
  assert.deepEqual(texts([dish("a", tuesday, [chicken(100)])], tuesday), [
    ["Chicken", 200, "both"],
  ]);
  assert.deepEqual(texts([dish("a", friday, [chicken(100)])], tuesday), []);
  assert.deepEqual(
    texts([dish("a", tuesday, [chicken(100)], {}, true)], tuesday),
    [],
  );
  const daily = repeat("daily", {});
  assert.equal(texts([daily], friday).length, 1);
  assert.deepEqual(texts([repeat("daily", { skip: [friday] })], friday), []);
  const veg: Shared<"vegDays"> = {
    ...{ kind: "vegDays", id: "2", archived: false },
    body: { sets: [{ from: monday, days: [4] }] },
  };
  assert.deepEqual(texts([daily, veg], friday), []);
  assert.equal(texts([daily, veg], tuesday).length, 1);
});

test("one tick counts in both lists, and only for the days it was bought for", () => {
  const plan = [
    dish("curry", tuesday, [chicken(250)]),
    dish("kebab", friday, [chicken(100)]),
  ];
  const [need] = toBuy(home(plan), [], tuesday, tuesday);
  const [line] = groceries(home(plan), monday);
  assert.equal(need.id, tickId(monday, line));
  assert.deepEqual(need.bought, { quantity: 500, unknown: 0 });
  const bought = tick(need.id, 500);
  assert.deepEqual(texts([...plan, bought], tuesday), []);
  assert.deepEqual(texts([...plan, bought], friday), [
    ["Chicken", 200, "both"],
  ]);
  assert(!covered(line, bought.body));
  // All of it from the groceries.
  assert.deepEqual(texts([...plan, tick(need.id, 700)], friday), []);
  // Taking the second one back keeps the first.
  const later = toBuy(home([...plan, tick(need.id, 700)]), [], friday, friday);
  assert.deepEqual(later[0].before, { quantity: 500, unknown: 0 });
  // More is planned after buying.
  const more = [dish("curry", tuesday, [chicken(300)]), bought];
  assert.deepEqual(texts(more, tuesday), [["Chicken", 100, "both"]]);
});

test("a meal for one person is only on their list, and choices are kept", () => {
  const mine: Rec = {
    ...{ kind: "meal", id: "own", parent: null, archived: false },
    body: {
      ...{ day: tuesday, time: "", slot: "Lunch", title: "Wrap" },
      ...{ portions: 1, items: [chicken(80), food("Curd", 1, "cup")] },
      ...{ note: "", steps: "" },
    },
  };
  const buying = (when: object, got = {}): Rec =>
    ({
      ...{ kind: "buying", id: "buying", parent: null, archived: false },
      body: { when, got },
    }) as Rec;
  assert.deepEqual(texts([], tuesday, tuesday, [mine]), [
    ["Chicken", 80, "me"],
  ]);
  assert.deepEqual(
    toBuy(null, [mine], tuesday, tuesday).map((n) => n.quantity),
    [80],
  );
  assert.deepEqual(
    texts([], tuesday, tuesday, [
      mine,
      buying({ curd: "day", chicken: "none" }),
    ]),
    [["Curd", 1, "me"]],
  );
  const [need] = toBuy(home([]), [mine], tuesday, tuesday);
  assert.deepEqual(
    texts([], tuesday, tuesday, [mine, buying({}, { [need.id]: need.bought })]),
    [],
  );
  // The choice for shared meals counts for both, a private one never does.
  const all: Shared<"buy"> = {
    ...{ kind: "buy", id: "buying", archived: false },
    body: { when: { rice: "sunday", chicken: "none" } },
  };
  const own = [buying({ rice: "day" })];
  assert.equal(whenOf(" RICE ", home([all]), own, false), "sunday");
  assert.equal(whenOf("Rice", home([all]), own, true), "day");
  assert.equal(whenOf("Chicken", home([all]), [], true), "none");
  assert.equal(whenOf("constructor", home([all]), own, true), "none");
  assert(validShared([all]));
  assert(!validShared([{ ...all, id: "other" }]));
  assert(!validShared([{ ...all, body: { when: { rice: "later" } } }]));
});

test("the ingredients of every dish of a meal reach the groceries", () => {
  const plan = [
    dish("rice", tuesday, [food("Rice", 100, "g")]),
    dish("dal", tuesday, [
      food("Lentils", 60, "g"),
      food("Tomato", 1, "piece"),
    ]),
    dish("chutney", tuesday, [food("tomato", 2, "piece")]),
  ];
  assert.deepEqual(
    groceries(home(plan), monday).map((l) => [l.name, l.quantity, l.dishes]),
    [
      ["Lentils", 120, ["dal"]],
      ["Rice", 200, ["rice"]],
      ["Tomato", 6, ["dal", "chutney"]],
    ],
  );
});
