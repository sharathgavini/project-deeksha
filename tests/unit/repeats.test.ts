import assert from "node:assert/strict";
import { test } from "node:test";
import type { Shared } from "../../src/contracts/household.ts";
import { validShared } from "../../src/contracts/household.ts";
import type { Repeating } from "../../src/contracts/repeats.ts";
import { datesOf, lastOf, repeatText } from "../../web/shared/repeats.ts";
import {
  dishOf,
  inDays,
  inWeek,
  mealsFor,
} from "../../web/features/household/meals.ts";
import { groceries } from "../../web/features/household/groceryLines.ts";
import { copyWeek } from "../../web/features/household/weekTemplates.ts";
import { dish, home, oats, week } from "../fixtures/household.ts";

const rule = (patch: Partial<Repeating>): Repeating => ({
  ...{ from: "2026-12-28", every: "day", n: 1, days: [], until: "", skip: [] },
  ...patch,
});
const repeat = (id: string, patch: Partial<Repeating>): Shared<"repeat"> => {
  const { day: _, ...body } = dish(id, week, [oats]).body;
  return {
    ...{ kind: "repeat", id, archived: false },
    body: { ...body, ...rule(patch) },
  };
};

test("a meal comes back on the days that were chosen, also over a new year", () => {
  const to = "2027-01-11";
  const days = (patch: Partial<Repeating>, end = to) =>
    datesOf(rule(patch), "2026-12-01", end).map((d) => d.slice(5));
  assert.deepEqual(days({ n: 3 }), [
    "12-28",
    "12-31",
    "01-03",
    "01-06",
    "01-09",
  ]);
  assert.deepEqual(days({ n: 2, until: "2027-01-01" }), [
    "12-28",
    "12-30",
    "01-01",
  ]);
  assert.deepEqual(days({ every: "week", days: [0, 3] }), [
    "12-28",
    "12-31",
    "01-04",
    "01-07",
    "01-11",
  ]);
  // Every other week counts from the week that it starts in.
  assert.deepEqual(
    days({ from: "2026-12-30", every: "week", n: 2, days: [0, 4] }),
    ["01-01", "01-11"],
  );
  assert.deepEqual(days({ skip: ["2026-12-29"], until: "2026-12-30" }), [
    "12-28",
    "12-30",
  ]);
  // The last day stands in where a month is too short, and only there.
  assert.deepEqual(
    days({ from: "2026-12-31", every: "month" }, "2028-03-31").slice(0, 5),
    ["12-31", "01-31", "02-28", "03-31", "04-30"],
  );
  assert(
    datesOf(
      rule({ from: "2026-12-31", every: "month" }),
      "2028-02-01",
      "2028-02-29",
    ).includes("2028-02-29"),
  );
  assert.equal(lastOf(rule({ every: "week", days: [0, 3] }), 4), "2027-01-07");
  assert.equal(lastOf(rule({}), 1), "2026-12-28");
});

test("a repeat says how often it comes", () => {
  const says = (patch: Partial<Repeating>) => repeatText(rule(patch));
  assert.equal(says({}), "Repeats every day");
  assert.equal(says({ n: 2 }), "Repeats every other day");
  assert.equal(says({ n: 5 }), "Repeats every 5 days");
  assert.equal(says({ every: "week", days: [4, 0] }), "Repeats every Mon, Fri");
  assert.equal(
    says({ every: "week", n: 2, days: [0] }),
    "Repeats every 2 weeks on Mon",
  );
  assert.equal(says({ every: "month" }), "Repeats every month on the 28th");
  assert.match(says({ until: "2027-01-31" }), / until 31 Jan/);
});

test("one day of a repeat can differ or be left out", () => {
  const all = repeat("daily", {});
  const other = dish("daily-2026-12-30", "2026-12-30", [], { title: "Other" });
  const out = dish("daily-2026-12-31", "2026-12-31", [oats], {}, true);
  const both = home([all, other, out]);
  const plan = inWeek(both, week);
  assert.deepEqual(
    plan.map((d) => [d.body.day.slice(8), d.body.title]).sort(),
    [
      ["01", "daily"],
      ["02", "daily"],
      ["03", "daily"],
      ["28", "daily"],
      ["29", "daily"],
      ["30", "Other"],
    ],
  );
  assert.deepEqual(inDays(both, "2026-12-27"), []);
  assert.equal(dishOf(both, "daily-2027-01-01")?.body.title, "daily");
  assert.equal(dishOf(both, "daily-2026-12-31")?.archived, true);
  assert.equal(dishOf(both, "daily-2026-12-27"), undefined);
  assert.equal(mealsFor(both, "2026-12-29")[0].id, "daily-2026-12-29");
  // Bought for both, on each of the five days that are left.
  const lines = groceries(both, week);
  assert.equal(lines.find((l) => l.name === "Oats")?.quantity, 500);
  // Copying a week leaves out what comes back by itself.
  const next = copyWeek(both, week, "2027-01-04", week);
  assert.deepEqual(
    next.add.map((d) => d.body.title),
    [],
  );
});

test("a repeat without a day or with an end before its start is refused", () => {
  assert(validShared([repeat("a", { every: "week", days: [1] })]));
  for (const bad of [
    { every: "week" as const },
    { until: "2026-12-27" },
    { n: 0 },
    { days: [7] },
    { days: [1, 1] },
    { from: "2026-02-30" },
    { skip: ["soon"] },
  ])
    assert(!validShared([repeat("a", bad)]), JSON.stringify(bad));
  assert(!validShared([repeat("a".repeat(37), {})]));
  assert(!validShared([repeat("a_b", {})]));
});
