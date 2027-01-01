import assert from "node:assert/strict";
import { test } from "node:test";
import { compile, type Block } from "../../src/planning/weekly/compile.ts";
import { validChanges } from "../../src/contracts/records.ts";

import { source } from "../fixtures/weeklySources.ts";
const base = {
  day: "2026-12-31",
  title: "Gym",
  area: "Health",
  time: "07:00",
  minutes: 45,
};
test("a week creates native dated records without overwriting templates or making duplicate agenda entries", () => {
  const input: Block[] = [
    { ...base, gym: [{ name: "Chest press", sets: 3, reps: 8, load: 10 }] },
    { ...base, title: "Rehab", rehab: "b" },
    { ...base, title: "Cycling", ride: { km: 45 } },
    {
      ...base,
      area: "Learn",
      title: "Study",
      study: {
        subject: "Systems",
        cue: "What is a worker?",
        material: "Implement a pool",
      },
    },
    {
      ...base,
      title: "Oats",
      meal: { recipe: "c", slot: "Breakfast", portions: 1 },
    },
    { ...base, area: "Create", title: "Trip", create: { type: "Shoot" } },
    {
      ...base,
      area: "Create",
      title: "Trip",
      create: { type: "Post", platform: "Video" },
    },
    { ...base, area: "Life", title: "Visit", life: "Travel" },
    { ...base, area: "Career", title: "Prep" },
  ];
  const before = structuredClone(source);
  const { items, records, groceries } = compile(input, source);
  assert.deepEqual(source, before);
  assert.ok(validChanges(records));
  assert.equal(items.length, 6);
  assert.equal(records.filter((r) => r.kind === "content").length, 1);
  for (const kind of [
    "rideTarget",
    "study",
    "studyPlan",
    "topic",
    "project",
    "post",
    "session",
  ])
    assert(records.some((r) => r.kind === kind));
  const plans = records.filter((r) => r.kind === "plan");
  assert.equal(plans[0].body.steps[0].target?.reps, 8);
  assert.equal(plans[1].body.steps[0].instructions, "Prescribed");
  const ingredient = records.find((r) => r.kind === "meal")!.body.items[0];
  assert.equal(ingredient.kcal, 200);
  assert.equal(ingredient.fat, null);
  assert.match(groceries.join(), /50 g/);
});
test("a Rehab routine keeps the body area of each exercise", () => {
  const areas = source.map((r) =>
    r.kind === "library" && r.id === "a"
      ? { ...r, body: { ...r.body, bodyArea: "Calves" as const } }
      : r,
  );
  const { records } = compile([{ ...base, title: "Rehab", rehab: "b" }], areas);
  assert(validChanges(records));
  const plan = records.find((r) => r.kind === "plan")!;
  assert.deepEqual(
    plan.body.steps.map((s) => s.bodyArea),
    ["Calves"],
  );
});
test("unknown keys, incompatible plans, missing or archived sources fail the whole proposal", () => {
  for (const bad of [
    { owner: "other" },
    { rehab: "unknown" },
    { rehab: "b", ride: { km: 1 } },
    { gym: [{ name: "Row", sets: 99 }] },
    { area: "Learn", gym: [{ name: "Row" }] },
    { mode: "Sick" },
    { time: "23:50", minutes: 20 },
  ]) {
    assert.throws(() => compile([base, { ...base, ...bad } as Block], source));
  }
  assert.throws(() =>
    compile(
      [{ ...base, rehab: "b" }],
      source.map((r) => ({ ...r, archived: true })),
    ),
  );
});

test("a new private recipe is shared by repeated meals within one week", () => {
  const meal = {
    slot: "Breakfast" as const,
    portions: 1,
    dish: {
      servings: 2,
      steps: "Simmer",
      items: [{ name: "Oats", quantity: 100, unit: "g" as const, kcal: 370 }],
    },
  };
  const b = { ...base, title: "Oats", meal };
  const out = compile([b, { ...b, day: "2027-01-01" }], []);
  assert.equal(out.records.filter((r) => r.kind === "recipe").length, 1);
  const first = out.records.find((r) => r.kind === "meal");
  assert.equal(first?.body.items[0].quantity, 50);
  assert.equal(first?.body.items[0].kcal, 185);
  assert.equal(first?.body.items[0].protein, null);
  assert.throws(() => compile([{ ...b, meal: { ...meal, recipe: "a" } }], []));
});
