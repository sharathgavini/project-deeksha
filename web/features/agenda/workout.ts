// The workout of one block, made or changed in place. Gym and Rehab follow the
// same rules. Nothing here touches a routine, another day or what was logged.
import type { Item } from "../../../src/contracts/plan.ts";
import type {
  Category,
  Demo,
  Target,
} from "../../../src/contracts/exercises.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import type { PlanStep } from "../../../src/contracts/routines.ts";
import { newId } from "../../shared/newId.ts";
import { active, children } from "../../shared/records.ts";
import { exactDemo } from "../exercises/moves.ts";
import { blockArea, fits, ridden, trainingDay } from "./purpose.ts";
import { planFrom, sameName } from "./routines.ts";
import { logOf } from "./steps.ts";

export type WorkoutRow = {
  // The key of its step, or one of its own while the step is new.
  key: string;
  // What it was opened with. `saved` when that is in the plan of this block.
  step?: PlanStep;
  saved: boolean;
  title: string;
  target: Target;
  amount: string;
  minutes: string;
  instructions: string;
  // Chosen here. Blank is none, and undefined leaves it to the name.
  demo?: Demo;
};
export type WorkoutDraft = {
  // Blank for a routine that is neither.
  kind: Category | "";
  title: string;
  objective: string;
  // The routine it was copied from.
  parent: string | null;
  // Takes the place of the plan the block has, which stays on record.
  fresh: boolean;
  reuse: boolean;
  rows: WorkoutRow[];
};
const noTarget: Target = {
  sets: null,
  reps: null,
  seconds: null,
  rest: null,
  load: null,
  unit: "kg",
};
const isSet = ({ unit: _, ...target }: Target) =>
  Object.values(target).some((v) => v !== null);

// A chosen type goes before the title of the block.
export function workoutKind(item: Item, plan?: Rec<"plan">): Category | "" {
  if (plan?.body.category) return plan.body.category;
  const named = trainingDay(item);
  if (named) return named;
  const kinds = new Set(
    plan?.body.steps.map((s) => s.category).filter((kind) => !!kind),
  );
  return kinds.size === 1 ? ([...kinds][0] as Category) : "";
}
// Whether the plan of a block is a workout, and not a study routine.
export const hasWorkout = (item: Item, plan?: Rec<"plan">) =>
  !!plan?.body.category || (blockArea(item) === "Health" && !ridden(item));
// A new entry starts in the area Planner, whatever it is for.
export const takesWorkout = (item: Item, plan?: Rec<"plan">) =>
  !!item.kind &&
  item.kind !== "goal" &&
  (hasWorkout(item, plan) || (!plan && blockArea(item) === "Planner"));

export function routinesFor(
  item: Item,
  records: Rec[],
  kind: Category | "",
): Rec<"routine">[] {
  const library = new Map(
    children(records, "library").map((r) => [r.id, r.body.category]),
  );
  return children(records, "routine").filter(
    (r) =>
      active(r) &&
      fits(
        item,
        r.body.area,
        r.body.steps.map((step) => library.get(step.item)),
        kind,
      ),
  );
}

// 3 × 10 and 3 × 20 s become numbers. Any other quantity stays as it was typed.
function split(amount: string, target?: Target) {
  const match = !target && amount.match(/^(\d{1,2}) ?[×x] ?(\d{1,3})( s)?$/);
  const [sets, count] = match ? [Number(match[1]), Number(match[2])] : [0, 0];
  return sets > 0 && sets <= 30 && count > 0
    ? {
        amount: "",
        target: {
          ...noTarget,
          sets,
          [match && match[3] ? "seconds" : "reps"]: count,
        },
      }
    : { amount, target: target ?? noTarget };
}
const rowOf = (step: PlanStep, saved: boolean): WorkoutRow => ({
  key: step.key,
  step,
  saved,
  title: step.title,
  ...split(step.amount, step.target),
  minutes: String(step.minutes ?? ""),
  instructions: step.instructions,
});
export const newRow = (): WorkoutRow => ({
  key: crypto.randomUUID(),
  saved: false,
  title: "",
  target: noTarget,
  amount: "",
  minutes: "",
  instructions: "",
});
export const newWorkout = (kind: Category | ""): WorkoutDraft => ({
  ...{ kind, title: "", objective: "", parent: null },
  ...{ fresh: true, reuse: false, rows: [] },
});
export const workoutOf = (item: Item, plan: Rec<"plan">): WorkoutDraft => ({
  kind: workoutKind(item, plan),
  title: plan.body.title,
  objective: plan.body.objective,
  parent: plan.parent,
  fresh: false,
  reuse: false,
  rows: plan.body.steps.map((step) => rowOf(step, true)),
});
export function workoutFrom(
  routine: Rec<"routine">,
  records: Rec[],
  item: Item,
  kind: Category | "",
): WorkoutDraft {
  const { title, objective, steps } = planFrom(routine, records, item).body;
  return {
    ...{ kind, title, objective, parent: routine.id },
    ...{ fresh: true, reuse: false },
    rows: steps.map((step) => ({
      ...rowOf(step, false),
      key: crypto.randomUUID(),
    })),
  };
}

// The exercises to choose from. Those of the other kind stay out.
export const exercisesFor = (records: Rec[], kind: Category | "") =>
  children(records, "library").filter(
    (r) => active(r) && (!kind || !r.body.category || r.body.category === kind),
  );
// Fills in what the library knows of an exercise, where nothing was typed yet.
export function withUsual(row: WorkoutRow, library: Rec<"library">[]) {
  const known = library.find((l) => sameName(l.body.title, row.title))?.body;
  if (
    !known ||
    (row.step && sameName(row.step.title, row.title)) ||
    isSet(row.target) ||
    row.amount ||
    row.minutes ||
    row.instructions
  )
    return row;
  return {
    ...row,
    ...split(known.amount),
    minutes: String(known.minutes ?? ""),
    instructions: known.instructions,
  };
}

// A blank one in a step means that none was known when it was saved. A step
// without the field was left without a demonstration on purpose.
function stepDemo(step: PlanStep, library: Rec<"library">[]): Demo {
  if (step.demo !== "") return step.demo ?? "";
  const answer = library.find((l) => l.id === step.item)?.body.demo;
  const exact = exactDemo(step.title);
  // Another answer in the library speaks against the match.
  return answer === undefined || answer === exact ? exact : "";
}
// What a row of the form shows and saves.
export function demoOf(
  row: WorkoutRow,
  library: Rec<"library">[],
  kind: Category | "",
): Demo {
  const { step, title, demo } = row;
  if (demo !== undefined) return demo;
  if (step && sameName(step.title, title))
    return kind ? stepDemo(step, library) : (step.demo ?? "");
  const known = library.find((l) => sameName(l.body.title, title))?.body;
  if (!(known?.category ?? kind)) return "";
  return (known?.category ? known.demo : undefined) ?? exactDemo(title);
}
// What a saved step shows. The plan of an attached routine keeps to what was
// confirmed in the library when it was attached.
export const shownDemo = (
  plan: Rec<"plan">,
  step: PlanStep,
  records: Rec[],
): Demo =>
  plan.body.category && step.category
    ? stepDemo(step, children(records, "library"))
    : (step.demo ?? "");

// Whether something was recorded for a step. Such a step keeps what it asked
// for, so that the log still says what it was measured against.
export function isLogged(records: Rec[], plan: Rec<"plan">, key: string) {
  const log = logOf(records, plan, key)?.body;
  return (
    !!log &&
    (log.state !== "Pending" ||
      !!log.sets?.length ||
      !!log.actual ||
      !!log.note ||
      log.discomfort != null)
  );
}

// Everything to save for a draft, in the order in which it has to be written.
export function workoutChanges(
  draft: WorkoutDraft,
  records: Rec[],
  item: Item,
  plan?: Rec<"plan">,
): Rec[] {
  const { kind, objective, rows } = draft;
  const title = draft.title.trim() || kind || "Workout";
  const id = newId("plan");
  const routineId = draft.reuse && rows.length ? newId("routine") : null;
  // Also the plan of a first try whose answer was lost.
  const kept = plan && (!draft.fresh || plan.id === id) ? plan : undefined;
  const logged = (kept?.body.steps ?? []).filter((s) =>
    isLogged(records, kept!, s.key),
  );
  const library = exercisesFor(records, kind);
  const changed = new Map<string, Rec<"library">>();
  // A key that has a log never names another exercise.
  const taken = new Set([
    ...(kept
      ? children(records, "progress", kept.id).map((r) => r.body.step)
      : []),
    ...logged.map((s) => s.key),
    ...rows.flatMap((r) => (r.saved && r.step ? [r.step.key] : [])),
  ]);
  function freeKey() {
    let key = 1;
    while (taken.has(String(key))) key++;
    if (key > 99) throw Error("This workout has too many changes.");
    taken.add(String(key));
    return String(key);
  }
  function exercise(name: string) {
    const known = library.find((l) => sameName(l.body.title, name));
    if (known) return known;
    const made: Rec<"library"> = {
      kind: "library",
      id: newId("library"),
      parent: null,
      archived: false,
      body: {
        ...{ title: name.trim(), instructions: "", link: "", amount: "" },
        minutes: null,
        ...(kind && { category: kind }),
      },
    };
    library.push(made);
    changed.set(made.id, made);
    return made;
  }
  // Only where the library has no answer yet, so that one day changes no other.
  function remember(id: string, demo: Demo) {
    const at = library.findIndex((l) => l.id === id);
    const body = library[at]?.body;
    const category = body?.category ?? kind;
    if (!demo || !body || !category || body.demo !== undefined) return;
    library[at] = { ...library[at], body: { ...body, category, demo } };
    changed.set(id, library[at]);
  }
  const steps = rows.map((row): PlanStep => {
    const old = row.step;
    const done = row.saved && logged.find((s) => s.key === old?.key);
    if (done) return done;
    const demo = demoOf(row, library, kind);
    const same = !!old && sameName(old.title, row.title);
    // Left out here on purpose, now or when it was saved before.
    const none =
      row.demo === "" ||
      (row.demo === undefined && same && old.demo === undefined);
    const given = {
      key: row.saved && kept && old ? old.key : freeKey(),
      amount: row.amount.trim(),
      minutes: row.minutes === "" ? null : Number(row.minutes),
      instructions: row.instructions.trim(),
      ...(isSet(row.target) && { target: row.target }),
      ...(!none && { demo }),
    };
    if (same && (!kind || !old.category || old.category === kind)) {
      const { target: _, demo: __, ...rest } = old;
      if (row.demo) remember(old.item, row.demo);
      return { ...rest, ...given };
    }
    const source = exercise(row.title);
    if (changed.has(source.id) && !source.body.instructions)
      source.body.instructions = given.instructions;
    if (row.demo || changed.has(source.id)) remember(source.id, demo);
    const { body } = source;
    return {
      ...given,
      item: source.id,
      title: body.title,
      link: body.link,
      category: body.category ?? kind,
      ...(body.equipment && { equipment: body.equipment }),
    };
  });
  // Logged on another device after this was opened.
  for (const step of logged)
    if (!steps.some((s) => s.key === step.key)) steps.push(step);

  const made: Rec[] = [];
  if (routineId) {
    for (const step of steps)
      remember(step.item, kind ? stepDemo(step, library) : "");
    const all = new Map(
      [...children(records, "library"), ...changed.values()].map((r) => [
        r.id,
        r,
      ]),
    );
    made.push({
      kind: "routine",
      id: routineId,
      parent: null,
      archived: false,
      body: {
        ...{ title, area: "Health", objective },
        steps: steps.map(({ item, amount, minutes, target, instructions }) => {
          const source = all.get(item)!;
          // Without an answer it would come back as something else.
          if (kind && source.body.category === undefined)
            changed.set(item, {
              ...source,
              body: { ...source.body, category: kind },
            });
          return {
            ...{ item, amount, minutes },
            ...(target && { target }),
            ...(instructions !== source.body.instructions && { instructions }),
          };
        }),
      },
    });
  }
  const body = {
    ...{ entry: item.id, day: item.date, title, objective, steps },
    ...(kind && { category: kind }),
  };
  return [
    ...changed.values(),
    ...made,
    ...(plan && !kept ? [{ ...plan, archived: true }] : []),
    kept
      ? { ...kept, body }
      : {
          kind: "plan",
          id,
          parent: routineId ?? draft.parent,
          archived: false,
          body,
        },
  ];
}
