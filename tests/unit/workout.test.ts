import assert from "node:assert/strict";
import { test } from "node:test";
import type { Item } from "../../src/contracts/plan.ts";
import { validChanges, type Rec } from "../../src/contracts/records.ts";
import { planFrom, stepProgress } from "../../web/features/agenda/routines.ts";
import {
  plannedOf,
  progress,
  size,
  targetText,
} from "../../web/features/agenda/steps.ts";
import {
  newRow,
  newWorkout,
  routinesFor,
  mayTakeWorkout,
  takesWorkout,
  withUsual,
  workoutChanges,
  workoutFrom,
  workoutOf,
  type WorkoutDraft,
  type WorkoutRow,
} from "../../web/features/agenda/workout.ts";
import { attachments, copyWeek, empty } from "../../web/features/week/draft.ts";
import { plannedSets } from "../../web/features/health/sessions.ts";
import { withIds, type Ids } from "../../web/shared/newId.ts";
import { block } from "../fixtures/plan.ts";

const day = "2026-03-18";
const item = block("upper", "Upper body", day, "07:00");
const target = {
  ...{ sets: 3, reps: 8, seconds: null, rest: 90, load: 20 },
  unit: "kg" as const,
};
const row = (title: string, more: Partial<WorkoutRow> = {}) => ({
  ...newRow(),
  title,
  ...more,
});
const draftOf = (
  kind: "Gym" | "Rehab",
  rows: WorkoutRow[],
  more: Partial<WorkoutDraft> = {},
) => ({ ...newWorkout(kind), rows, ...more });
const pick = <K extends Rec["kind"]>(all: Rec[], kind: K) =>
  all.filter((r) => r.kind === kind) as Rec<K>[];
const merge = (records: Rec[], changes: Rec[]) => [
  ...records.filter(
    (r) => !changes.some((c) => c.kind === r.kind && c.id === r.id),
  ),
  ...changes,
];
const gym = () =>
  workoutChanges(
    draftOf("Gym", [row("Bench press", { target }), row("Row")], {
      title: "Push",
    }),
    [],
    item,
  );

test("a workout is made without a routine, also before it has exercises", () => {
  const made = gym();
  assert(validChanges(made));
  assert.deepEqual(
    made.map((r) => r.kind),
    ["library", "library", "plan"],
  );
  const [plan] = pick(made, "plan");
  assert.equal(plan.parent, null);
  assert.equal(plan.body.category, "Gym");
  assert.deepEqual(plan.body.steps[0].target, target);
  assert.equal(size(plan.body.steps[0]), "3 × 8 reps · 20 kg · rest 90 s");
  assert.equal(stepProgress(made, true).get("upper"), "Push · 0 of 2 steps");

  const named = workoutChanges(draftOf("Rehab", []), [], item);
  assert(validChanges(named));
  assert.equal(stepProgress(named, true).get("upper"), "Rehab");
});

test("a target reads as sets and tells holds from repetitions", () => {
  const hold = { ...target, reps: null, seconds: 20, load: null, rest: 30 };
  assert.equal(targetText(hold), "3 × 20 s · rest 30 s");
  assert.equal(
    targetText({ ...hold, reps: 5, rest: null }),
    "3 × 5 reps, hold 20 s",
  );
  assert.equal(targetText({ ...hold, seconds: null, rest: null }), "3 sets");
  const [plan] = pick(gym(), "plan");
  const [step] = plan.body.steps;
  assert.deepEqual(plannedOf(step), {
    ...{ sets: 3, reps: 8, seconds: null, load: 20, unit: "kg" },
  });
  const old = { ...step, target: undefined, amount: "3 × 8" };
  assert.deepEqual(plannedOf(old), plannedSets("3 × 8"));
  for (const bad of [
    { ...target, sets: 0 },
    { ...target, reps: 1.5 },
    { ...target, load: -1 },
    { ...target, unit: "stone" },
  ])
    assert(
      !validChanges([
        {
          ...plan,
          body: { ...plan.body, steps: [{ ...step, target: bad }] },
        },
      ]),
    );
});

test("editing keeps logged exercises, their keys and their targets", () => {
  let records = gym();
  const [plan] = pick(records, "plan");
  records = [...records, progress(plan, "1", { state: "Done", day })];
  const draft = workoutOf(item, plan);
  const [bench, other] = draft.rows;
  const changes = workoutChanges(
    {
      ...draft,
      // The unlogged one goes, and the logged one was changed or left out.
      rows: [row("Dip"), { ...bench, title: "Else", amount: "9" }],
    },
    records,
    item,
    plan,
  );
  const [next] = pick(changes, "plan");
  assert.equal(next.id, plan.id);
  assert.deepEqual(next.body.steps[1], plan.body.steps[0]);
  assert.equal(next.body.steps[0].title, "Dip");
  assert.notEqual(next.body.steps[0].key, "1");
  const without = workoutChanges(
    { ...draft, rows: [other] },
    records,
    item,
    plan,
  );
  assert.deepEqual(
    pick(without, "plan")[0].body.steps.map((s) => s.key),
    ["2", "1"],
  );
  // A key with a log that was taken back never names another exercise.
  const undone = merge(records, [
    progress(plan, "1", { state: "Pending", day }),
  ]);
  const [swapped] = pick(
    workoutChanges({ ...draft, rows: [row("Dip")] }, undone, item, plan),
    "plan",
  );
  assert.deepEqual(
    swapped.body.steps.map((s) => [s.key, s.title]),
    [["2", "Dip"]],
  );
});

test("a saved routine is a start, and another one can be made", () => {
  const made = workoutChanges(
    draftOf("Rehab", [row("Heel slide", { target, instructions: "Slowly" })], {
      title: "Knee",
      reuse: true,
    }),
    [],
    item,
  );
  assert(validChanges(made));
  const [routine] = pick(made, "routine");
  const [plan] = pick(made, "plan");
  assert.equal(plan.parent, routine.id);
  assert.deepEqual(routine.body.steps[0].target, target);
  assert.deepEqual(planFrom(routine, made, item).body.steps, plan.body.steps);
  assert.deepEqual(routinesFor(item, made, "Rehab"), [routine]);
  assert.deepEqual(routinesFor(item, made, "Gym"), []);

  // Changing one day leaves the routine and the other day as they were.
  const later = { ...item, id: "later" };
  const copy = workoutFrom(routine, made, later, "Rehab");
  copy.rows[0].target = { ...target, reps: 5 };
  const changes = workoutChanges(copy, made, later);
  assert.deepEqual(
    changes.map((r) => r.kind),
    ["plan"],
  );
  const [second] = pick(changes, "plan");
  assert.equal(second.parent, routine.id);
  assert.equal(second.body.steps[0].target?.reps, 5);

  // Another routine takes the place of the plan, which stays on record.
  const replaced = pick(
    workoutChanges(copy, merge(made, changes), item, plan),
    "plan",
  );
  assert.deepEqual(
    replaced.map((p) => [p.id === plan.id, p.archived]),
    [
      [true, true],
      [false, false],
    ],
  );
});

test("saving again after a lost answer writes the same rows", () => {
  const ids: Ids = {};
  const draft = draftOf("Gym", [row("Dip"), row("Row")], { reuse: true });
  const save = (records: Rec[], plan?: Rec<"plan">) => {
    let made: Rec[] = [];
    withIds(ids, () => (made = workoutChanges(draft, records, item, plan)));
    return made;
  };
  const first = save([]);
  const second = save(first, pick(first, "plan")[0]);
  assert(validChanges(second));
  assert.deepEqual(merge(first, second).length, first.length);
  assert.deepEqual(pick(second, "plan"), pick(first, "plan"));
});

test("exercises of the other kind stay apart, and usual values fill in", () => {
  const known: Rec<"library"> = {
    kind: "library",
    id: "squat",
    parent: null,
    archived: false,
    body: {
      ...{ title: "Squat", instructions: "Slow", link: "", amount: "3 × 20 s" },
      ...{ minutes: null, category: "Gym" as const },
    },
  };
  const usual = withUsual(row("squat"), [known]);
  assert.equal(usual.instructions, "Slow");
  assert.deepEqual([usual.target.sets, usual.target.seconds], [3, 20]);
  const typed = row("Squat", { instructions: "Mine" });
  assert.equal(withUsual(typed, [known]), typed);
  const steps = (kind: "Gym" | "Rehab") =>
    pick(
      workoutChanges(draftOf(kind, [row("Squat")]), [known], item),
      "plan",
    )[0].body.steps;
  assert.equal(steps("Gym")[0].item, "squat");
  assert.notEqual(steps("Rehab")[0].item, "squat");
  assert.equal(steps("Rehab")[0].category, "Rehab");
});

test("only blocks that can hold a workout offer one", () => {
  const at = (title: string, area: string, kind: Item["kind"] = "block") =>
    takesWorkout({ ...item, title, area, kind });
  // In Planner it has to be asked for, so an office block shows none.
  assert(!at("Office", "Planner"));
  assert(at("Gym", "Planner"));
  const asks = (title: string, area = "Planner") =>
    mayTakeWorkout({ ...item, title, area, kind: "block" });
  assert(asks("Upper body"));
  assert(!asks("Gym"));
  assert(!asks("Study SQL"));
  assert(!asks("Upper body", "Learn"));
  assert(at("Upper body", "Health"));
  assert(!at("Upper body", "Health", "goal"));
  assert(!at("Long ride", "Health"));
  assert(!at("Study SQL", "Planner"));
  assert(!at("Interview", "Career"));
});

test("a copied week takes a workout without a routine along, not its logs", () => {
  const records = gym();
  const data = { items: [item], modes: {} };
  const draft = copyWeek(data, records, empty, "2026-03-16", "2026-03-23", day);
  const made = attachments(data, records, draft) as Rec<"plan">[];
  assert.deepEqual(
    made.map((p) => [p.body.title, p.body.day, p.parent]),
    [["Push", "2026-03-25", null]],
  );
});
