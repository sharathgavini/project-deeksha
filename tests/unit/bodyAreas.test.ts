import assert from "node:assert/strict";
import { test } from "node:test";
import { bodyAreas, type BodyArea } from "../../src/contracts/exercises.ts";
import { validChanges, type Rec } from "../../src/contracts/records.ts";
import type { PlanStep } from "../../src/contracts/routines.ts";
import {
  areasOf,
  minutesOf,
  secondsOf,
} from "../../web/features/agenda/areas.ts";
import { planFrom } from "../../web/features/agenda/routines.ts";
import {
  workoutChanges,
  workoutFrom,
  workoutOf,
} from "../../web/features/agenda/workout.ts";
import { block } from "../fixtures/plan.ts";

const item = block("rehab", "Rehab", "2026-03-18", "07:00");
const exercise = (
  id: string,
  bodyArea?: BodyArea,
  more: object = {},
): Rec<"library"> => ({
  ...{ kind: "library", id, parent: null, archived: false },
  body: {
    ...{ title: "Exercise " + id, instructions: "Slowly " + id, link: "" },
    ...{ amount: "2 × 10", minutes: null, category: "Rehab" },
    ...(bodyArea && { bodyArea }),
    ...more,
  },
});
const library = [
  exercise("a", "Calves"),
  exercise("b", "Neck"),
  exercise("c"),
  exercise("d", "Calves"),
];
const routine: Rec<"routine"> = {
  ...{ kind: "routine", id: "routine", parent: null, archived: false },
  body: {
    ...{ title: "Everything", area: "Health", objective: "" },
    steps: library.map((r) => ({ item: r.id, amount: "", minutes: null })),
  },
};
const records: Rec[] = [...library, routine];
const ids = (steps: PlanStep[]) => steps.map((s) => s.item).join("");

test("a body area is one of eight, and can be left out", () => {
  assert.deepEqual(bodyAreas, [
    ...["Neck", "Shoulders", "Wrists", "Back and core", "Hips and glutes"],
    ...["Knees and quads", "Hamstrings", "Calves"],
  ]);
  const plan = planFrom(routine, records, item);
  assert(validChanges([...records, plan]));
  for (const bodyArea of ["Elbow", "", null, 1]) {
    assert(!validChanges([exercise("a", undefined, { bodyArea })]));
    const steps = [{ ...plan.body.steps[0], bodyArea }];
    assert(
      !validChanges([{ ...plan, body: { ...plan.body, steps } } as never]),
    );
  }
});

test("a block takes all areas of a routine or only some, in its order", () => {
  const all = planFrom(routine, records, item).body.steps;
  assert.equal(ids(all), "abcd");
  assert.deepEqual(
    all.map((s) => s.bodyArea),
    ["Calves", "Neck", undefined, "Calves"],
  );
  assert.deepEqual(areasOf(all), [
    ["Neck", 1],
    ["Calves", 2],
    ["Other", 1],
  ]);
  const before = structuredClone(records);
  const some = planFrom(routine, records, item, ["Other", "Calves"]);
  assert(validChanges([some]));
  assert.equal(ids(some.body.steps), "acd");
  // What is left is the same as in the whole block.
  for (const step of some.body.steps)
    assert.deepEqual(
      step,
      all.find((s) => s.item === step.item),
    );
  const draft = workoutFrom(routine, records, item, "Rehab", ["Calves"]);
  const changes = workoutChanges(draft, records, item);
  assert.deepEqual(
    changes.map((r) => r.kind),
    ["plan"],
  );
  const [plan] = changes as Rec<"plan">[];
  assert(validChanges(changes));
  assert.equal(ids(plan.body.steps), "ad");
  assert.equal(plan.body.steps[1].instructions, "Slowly d");
  // Editing the block, or naming another exercise in it, keeps the area.
  const edited = workoutOf(item, plan);
  edited.rows[0] = { ...edited.rows[0], title: "Exercise b" };
  const again = workoutChanges(edited, records, item, plan).at(-1);
  assert.deepEqual(
    (again as Rec<"plan">).body.steps.map((s) => s.bodyArea),
    ["Neck", "Calves"],
  );
  assert.deepEqual(records, before);
});

test("areas are offered only for Rehab, and where there are two", () => {
  const steps = planFrom(routine, records, item).body.steps;
  assert.deepEqual(areasOf(steps.map((s) => ({ ...s, category: "Gym" }))), []);
  assert.deepEqual(areasOf(steps.filter((s) => s.bodyArea !== "Neck")), []);
  assert.deepEqual(areasOf([]), []);
});

test("the time of an exercise follows its sets, repetitions and hold", () => {
  const [step] = planFrom(routine, records, item).body.steps;
  const noTarget = {
    ...{ sets: null, reps: null, seconds: null, rest: null, load: null },
    unit: "kg" as const,
  };
  for (const [amount, seconds] of [
    ["2 × 10", 2 * 10 * 6 + 20],
    ["2 x 10 each side", 2 * (2 * 10 * 6) + 20],
    ["3 × 20 s", 3 * 23 + 20],
    ["3 × 5 × 10 s each side", 2 * (3 * 5 * 13) + 20],
    ["3 sets of 8 reps, hold 5 seconds", 3 * 8 * 8 + 20],
    ["", 26],
  ] as const)
    assert.equal(secondsOf({ ...step, amount }), seconds, amount);
  assert.equal(
    secondsOf({
      ...step,
      amount: "Each side",
      target: { ...noTarget, sets: 2, reps: 5, seconds: 30 },
    }),
    2 * (2 * 5 * 33) + 20,
  );
  // A step that is only a length of time takes that long.
  assert.equal(secondsOf({ ...step, amount: "", minutes: 10 }), 600);
  assert.equal(minutesOf([step, step, step]), 7);
  assert.equal(minutesOf([{ ...step, amount: "" }]), 1);
});
