import assert from "node:assert/strict";
import { test } from "node:test";
import type { Target } from "../../src/contracts/exercises.ts";
import type { PlanStep } from "../../src/contracts/routines.ts";
import { figures } from "../../web/features/agenda/steps.ts";
import { wristOf } from "../../web/features/exercises/wrist.ts";

const none: Target = {
  sets: null,
  reps: null,
  seconds: null,
  rest: null,
  load: null,
  unit: "kg",
};
const step = (target: Partial<Target>, more: Partial<PlanStep> = {}) =>
  figures({
    key: "1",
    item: "a",
    title: "A",
    amount: "",
    minutes: null,
    instructions: "",
    link: "",
    target: { ...none, ...target },
    ...more,
  });

test("amounts are figures, without one set or a load told twice", () => {
  assert.deepEqual(
    step(
      { sets: 1, reps: 3, seconds: 10, load: 1 },
      { amount: "each side", equipment: "1 kg dumbbell" },
    ),
    {
      main: [
        ["3", "reps"],
        ["10 s", "hold"],
        ["1 kg", "load"],
      ],
      rest: "Each side · dumbbell",
    },
  );
  assert.deepEqual(step({ sets: 3, reps: 8, load: 40, rest: 90 }).main, [
    ["3 × 8", "reps"],
    ["40 kg", "load"],
    ["90 s", "rest"],
  ]);
  assert.deepEqual(step({ sets: 3, seconds: 20 }).main, [["3 × 20 s", "hold"]]);
  assert.deepEqual(step({ sets: 2 }).main, [["2", "sets"]]);
  assert.deepEqual(step({ sets: 1 }).main, [["1", "set"]]);
  // Another weight is not the same load.
  assert.equal(
    step({ load: 1 }, { equipment: "1 kg-plate" }).rest,
    "1 kg-plate",
  );
  assert.deepEqual(
    step({}, { target: undefined, amount: "2 pages", minutes: 5 }),
    { main: [["5", "min"]], rest: "2 pages" },
  );
});

test("wrist work for extensors and flexors never looks the same", () => {
  const looks = (
    [
      ["move:wristLowering", "Weighted wrist extensor lowering"],
      ["move:wristLowering", "Weighted wrist flexor lowering"],
      ["move:wristLowering", "Weighted wrist extensor stretch"],
      ["move:wristLowering", "Weighted wrist flexor stretch"],
      ["move:wristStretch", "Wrist extensor stretch"],
      ["move:wristStretch", "Wrist flexor stretch"],
    ] as const
  ).map(([demo, title]) => JSON.stringify(wristOf(demo, title)));
  assert.equal(new Set(looks).size, 6);
  assert.ok(!looks.includes(undefined!));
  // A name that tells neither keeps the whole figure, as does another movement.
  assert.equal(wristOf("move:wristStretch", "Wrist stretch"), undefined);
  assert.equal(
    wristOf("move:wristStretch", "Extensor and flexor stretch"),
    undefined,
  );
  assert.equal(wristOf("move:bridge", "Hip flexor bridge"), undefined);
});
