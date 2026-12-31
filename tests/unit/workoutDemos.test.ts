import assert from "node:assert/strict";
import { test } from "node:test";
import type { Item } from "../../src/contracts/plan.ts";
import { validChanges, type Rec } from "../../src/contracts/records.ts";
import {
  exactNames,
  exactDemo,
  suggest,
} from "../../web/features/exercises/moves.ts";
import { planFrom } from "../../web/features/agenda/routines.ts";
import {
  demoOf,
  newRow,
  newWorkout,
  shownDemo,
  workoutChanges,
  workoutOf,
  type WorkoutRow,
} from "../../web/features/agenda/workout.ts";
import { progress } from "../../web/features/agenda/steps.ts";
import { block } from "../fixtures/plan.ts";

const day = "2026-03-18";
const item: Item = block("upper", "Upper body", day, "07:00");
const make = (
  kind: "Gym" | "Rehab",
  rows: Partial<WorkoutRow>[],
  records: Rec[] = [],
  reuse = false,
) =>
  workoutChanges(
    {
      ...newWorkout(kind),
      reuse,
      rows: rows.map((r) => ({ ...newRow(), ...r })),
    },
    records,
    item,
  );
const pick = <K extends Rec["kind"]>(all: Rec[], kind: K) =>
  all.filter((r) => r.kind === kind) as Rec<K>[];
const demos = (changes: Rec[]) =>
  pick(changes, "plan")[0].body.steps.map((s) => s.demo);
const known = (title: string, more: object = {}): Rec<"library"> => ({
  kind: "library",
  id: "known",
  parent: null,
  archived: false,
  body: {
    ...{ title, instructions: "", link: "", amount: "", minutes: null },
    ...{ category: "Gym", ...more },
  },
});

test("only the plain name of a movement brings its demonstration", () => {
  for (const [move, names] of Object.entries(exactNames))
    for (const name of names.split("|")) {
      assert(suggest(name).includes(move as never), name);
      assert.equal(exactDemo(name), "move:" + move, name);
    }
  assert.equal(exactDemo(" Push-ups "), "move:pushUp");
  assert.equal(exactDemo("Glute bridges"), "move:bridge");
  for (const name of [
    ...["", "Test hold", "Incline bench press", "Good morning", "Step-down"],
    ...["Internal rotation", "Hip external rotation", "Press-up"],
    ...["Single-leg deadlift", "Bulgarian split squat", "Reverse lunge"],
  ])
    assert.equal(exactDemo(name), "", name);
});

test("a new exercise saves an exact match or the one that was chosen", () => {
  const made = make("Gym", [
    { title: "Bench press" },
    { title: "Incline bench press" },
    { title: "Sled shove", demo: "move:carry" },
    { title: "Squat", demo: "" },
  ]);
  assert(validChanges(made));
  // Left out on purpose has no demonstration at all, unlike no match.
  assert.deepEqual(demos(made), [
    "move:benchPress",
    "",
    "move:carry",
    undefined,
  ]);
  assert.deepEqual(demos(make("Rehab", [{ title: "Glute bridge" }])), [
    "move:bridge",
  ]);
  const plan = pick(made, "plan")[0];
  assert.deepEqual(
    plan.body.steps.map((s) => shownDemo(plan, s, made)),
    ["move:benchPress", "", "move:carry", ""],
  );
});

test("the answer in the library goes before a match", () => {
  const none = known("Squat", { demo: "" });
  assert.deepEqual(demos(make("Gym", [{ title: "squat" }], [none])), [""]);
  const file = `file:${crypto.randomUUID()}`;
  const own = known("Squat", { demo: file });
  assert.deepEqual(demos(make("Gym", [{ title: "Squat" }], [own])), [file]);
  // A choice for one day does not replace it, but fills in a missing one.
  const once = { title: "Squat", demo: "move:lunge" as const };
  assert.deepEqual(pick(make("Gym", [once], [own]), "library"), []);
  const [filled] = pick(make("Gym", [once], [known("Squat")]), "library");
  assert.equal(filled.id, "known");
  assert.equal(filled.body.demo, "move:lunge");
  // A match alone leaves an exercise that was there as it is.
  assert.deepEqual(
    pick(make("Gym", [{ title: "Squat" }], [known("Squat")]), "library"),
    [],
  );
});

test("a workout saved without one shows an exact match, also when logged", () => {
  const records = make("Gym", [{ title: "Bench press" }, { title: "Row" }]);
  const [plan] = pick(records, "plan");
  // As saved before the form knew of demonstrations.
  for (const step of plan.body.steps) step.demo = "";
  for (const { body } of pick(records, "library")) delete body.demo;
  const all = [...records, progress(plan, "1", { state: "Done", day })];
  const before = structuredClone(all);
  assert.equal(shownDemo(plan, plan.body.steps[0], all), "move:benchPress");
  const draft = workoutOf(item, plan);
  assert.equal(demoOf(draft.rows[1], pick(all, "library"), "Gym"), "move:row");
  const [next] = pick(workoutChanges(draft, all, item, plan), "plan");
  assert.deepEqual(next.body.steps[0], plan.body.steps[0]);
  assert.equal(next.body.steps[1].demo, "move:row");
  assert.deepEqual(all, before);
  // Without animation, by choice in the library.
  pick(all, "library")[0].body.demo = "";
  assert.equal(shownDemo(plan, plan.body.steps[0], all), "");
  // The plan of an attached routine shows only what was confirmed.
  const { category: _, ...body } = plan.body;
  const attached = { ...plan, body };
  assert.equal(shownDemo(attached, body.steps[1], all), "");
});

test("a routine made from a workout keeps its demonstrations", () => {
  const made = make("Rehab", [{ title: "Heel slide" }], [], true);
  assert(validChanges(made));
  const [routine] = pick(made, "routine");
  assert.equal(
    planFrom(routine, made, item).body.steps[0].demo,
    "move:heelSlide",
  );
});
