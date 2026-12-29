// Training, rehab and sleep figures. Everything here is worked out from what
// was recorded. A missing value stays null and is never counted as zero.
import type { Item } from "../../../src/contracts/plan.ts";
import type { Category, SetLog } from "../../../src/contracts/exercises.ts";
import type {
  ExerciseLog,
  ExerciseSummary,
} from "../../../src/contracts/history.ts";
import type { Bodies, Rec } from "../../../src/contracts/records.ts";
import type { PlanStep } from "../../../src/contracts/routines.ts";
import { shift } from "../../shared/dates.ts";
import { plural } from "../../shared/plural.ts";
import { active, children } from "../../shared/records.ts";
import { signed } from "./rideFigures.ts";

// Repeated sets are grouped: 2 × 8 reps at 60 kg, 6 reps at 60 kg.
export function setsText(sets: SetLog[]) {
  const groups: { text: string; count: number }[] = [];
  for (const { reps, load, unit, seconds } of sets) {
    const work = [
      reps !== null && plural(reps, "rep"),
      seconds !== null && seconds + " s",
    ]
      .filter(Boolean)
      .join(", ");
    const weight = load === null ? "" : `${load} ${unit}`;
    const text = work && weight ? work + " at " + weight : work || weight;
    const last = groups.at(-1);
    if (last?.text === text) last.count++;
    else groups.push({ text, count: 1 });
  }
  return groups
    .map((g) => (g.count > 1 ? g.count + " × " : "") + g.text)
    .join(", ");
}
// What one step asks for. A load only comes from a target.
export type Planned = Pick<SetLog, "reps" | "seconds"> &
  Partial<Pick<SetLog, "load" | "unit">> & { sets: number };
// Reads amounts such as 3 × 8 or 3 × 20 s. Anything else is left as text.
export function plannedSets(amount: string) {
  const match = amount.match(
    /^\s*(\d{1,2})\s*[×x*]\s*(\d{1,3})(?:\s*(s|secs?|seconds)\b|\s*(?:reps?\b.*|each\b.*|per\b.*)?$)/i,
  );
  const sets = Number(match?.[1]);
  if (!match || !sets || sets > 30) return null;
  const count = Number(match[2]);
  return {
    sets,
    reps: match[3] ? null : count,
    seconds: match[3] ? count : null,
  };
}

export const logText = (b: Bodies["progress"]) =>
  [
    b.sets?.length && setsText(b.sets),
    b.actual,
    b.discomfort != null && `Discomfort ${b.discomfort} of 10`,
  ]
    .filter(Boolean)
    .join(" · ");
export const stateText = (state?: string) =>
  state === "Partial" ? "Partly done" : state === "Skipped" ? "Skipped" : "";
// One logged session. A partly done one always says so.
export function sessionText(b: Bodies["progress"]) {
  const text = logText(b);
  return text
    ? [stateText(b.state), text].filter(Boolean).join(" · ")
    : (stateText(b.state) || "Done") + ", no sets recorded";
}
type State = Bodies["progress"]["state"];
const worked = (state: State) => state === "Done" || state === "Partial";
const happened = (r: Rec<"progress">) => active(r) && worked(r.body.state);

// Every logged step with its plan, latest first. Replaced plans keep theirs.
export function history(records: Rec[]) {
  const plans = new Map(children(records, "plan").map((p) => [p.id, p]));
  const items = new Map(
    children(records, "library").map((r) => [r.id, r.body]),
  );
  return children(records, "progress")
    .filter(happened)
    .flatMap((log) => {
      const plan = plans.get(log.parent!);
      const step = plan?.body.steps.find((s) => s.key === log.body.step);
      return plan && step ? [{ log, plan, step, entry: plan.body.entry }] : [];
    })
    .map((row) => ({ ...row, category: categoryOf(row.step, items) }))
    .reverse()
    .sort(byDay);
}
// The latest day first. Within a day the rows have to be in order already, with
// the one that was saved last in front.
type Performed = { log: Rec<"progress">; entry: string };
const byDay = (a: Performed, b: Performed) =>
  b.log.body.day.localeCompare(a.log.body.day);
// Plans saved before steps carried a category look it up.
const categoryOf = (
  step: PlanStep,
  items: Map<string, { category?: Category | "" }>,
) => step.category ?? items.get(step.item)?.category ?? "";
export const isExercise = (records: Rec[], step: PlanStep) =>
  !!categoryOf(
    step,
    new Map(children(records, "library").map((r) => [r.id, r.body])),
  );

export const kilograms = (set: SetLog) =>
  set.load === null ? null : set.load * (set.unit === "lb" ? 0.45359237 : 1);
// Only what both sessions recorded for every set is compared, except the top
// load, which needs one on each side.
export function changeText(now: SetLog[], before: SetLog[]) {
  const top = (sets: SetLog[]) => {
    const loads = sets.map(kilograms).filter((v) => v !== null);
    return loads.length ? Math.max(...loads) : null;
  };
  const sum = (sets: SetLog[], key: "reps" | "seconds") =>
    sets.length && sets.every((s) => s[key] !== null)
      ? sets.reduce((n, s) => n + s[key]!, 0)
      : null;
  const parts: string[] = [];
  const add = (
    a: number | null,
    b: number | null,
    word: string,
    same: string,
  ) => {
    if (a === null || b === null) return;
    const by = Math.round((a - b) * 10) / 10;
    parts.push(
      by
        ? signed(by) + word + (word === " rep" && Math.abs(by) !== 1 ? "s" : "")
        : same,
    );
  };
  add(top(now), top(before), " kg top load", "same top load");
  add(sum(now, "reps"), sum(before, "reps"), " rep", "same reps");
  add(sum(now, "seconds"), sum(before, "seconds"), " s hold", "same hold");
  const text = parts.join(", ");
  return text && text[0].toUpperCase() + text.slice(1);
}

// Work in one block on one day is one session, also when its plan was replaced
// in between.
function bySession(rows: Performed[]) {
  const sessions = new Map<string, Rec<"progress">[]>();
  for (const { entry, log } of rows) {
    const key = entry + "|" + log.body.day;
    sessions.set(key, [...(sessions.get(key) ?? []), log]);
  }
  return [...sessions.values()];
}

// Exercises with something logged, from the latest back: every log, and the
// logs that belong to one session together.
export function exercises(records: Rec[], category: Category) {
  const names = new Map(
    children(records, "library").map((r) => [r.id, r.body.title]),
  );
  const found = new Map<string, ReturnType<typeof history>>();
  for (const row of history(records)) {
    if (row.category !== category) continue;
    const rows = found.get(row.step.item) ?? [];
    rows.push(row);
    found.set(row.step.item, rows);
  }
  return [...found]
    .map(([item, rows]) => ({
      item,
      title: names.get(item) ?? rows[0].step.title,
      logs: rows.map((r) => r.log),
      sessions: bySession(rows),
    }))
    .sort((a, b) => fromLatest(a.logs[0], b.logs[0]));
}
// The latest first, and in the order of the routine within a day.
const fromLatest = (
  { body: a }: Rec<"progress">,
  { body: b }: Rec<"progress">,
) => b.day.localeCompare(a.day) || Number(a.step) - Number(b.step);
// The same list in the form in which the server gives it for all the years.
export const summaries = (
  records: Rec[],
  category: Category,
): ExerciseSummary[] =>
  exercises(records, category).map(({ item, title, logs, sessions }) => ({
    item,
    title,
    sessions: sessions.length,
    loaded: logs.some((l) => l.body.sets?.some((s) => s.load !== null)),
    last: logs[0],
    before: sessions[1]?.[0] ?? null,
  }));

// The log of a step on a day, as if it was done. The last time is the session
// before the one that it belongs to.
const performedOn = (
  plan: Rec<"plan">,
  step: PlanStep,
  day: string,
): Rec<"progress"> => ({
  kind: "progress",
  id: plan.id + "-" + step.key,
  parent: plan.id,
  archived: false,
  body: { step: step.key, state: "Done", actual: "", note: "", day },
});
const sessionBefore = (rows: Performed[], log: Rec<"progress">) => {
  const sessions = bySession(rows);
  const own = sessions.findIndex((logs) => logs.includes(log));
  return sessions[own + 1]?.[0];
};
// The last time this exercise was done, before a log of this step on a day.
// The log takes its place among the others, saved or not, so that the form
// compares with the same session as Health. A new category of the exercise
// does not hide what was lifted before it.
export function lastSession(
  records: Rec[],
  plan: Rec<"plan">,
  step: PlanStep,
  day: string,
) {
  const log = performedOn(plan, step, day);
  const saved = records.some((r) => r.kind === log.kind && r.id === log.id);
  const placed = saved
    ? records.map((r) => (r.kind === log.kind && r.id === log.id ? log : r))
    : [...records, log];
  return sessionBefore(
    history(placed).filter((h) => h.step.item === step.item),
    log,
  );
}
// The same from logs of this exercise alone, as the server gives them.
export function lastOf(
  logs: ExerciseLog[],
  plan: Rec<"plan">,
  step: PlanStep,
  day: string,
) {
  const log = performedOn(plan, step, day);
  const saved = logs.find((l) => l.log.id === log.id);
  const own = { log, entry: plan.body.entry, seq: saved?.seq ?? Infinity };
  return sessionBefore(
    [...logs.filter((l) => l !== saved), own].sort(
      (a, b) => byDay(a, b) || b.seq - a.seq,
    ),
    log,
  );
}

// The sessions of one answer. A session is compared with the one before it, so
// the last day waits for the next answer while there are older ones.
export function sessionPage(logs: Performed[], more: boolean) {
  const oldest = logs.at(-1)?.log.body.day ?? "";
  const waits = more && logs[0].log.body.day !== oldest;
  const sessions = bySession(logs);
  return {
    rows: sessions.flatMap((session, i) =>
      waits && session[0].body.day === oldest
        ? []
        : session.map((log) => ({
            log,
            before: sessions[i + 1]?.[0].body.sets,
          })),
    ),
    // The first day that is not part of the next answer.
    next: !more ? "" : waits ? shift(oldest, 1) : oldest,
  };
}

// Of two logs of one exercise in one session, the one that says more counts.
const rank: Record<State, number> = {
  Pending: 0,
  Skipped: 1,
  Partial: 2,
  Done: 3,
};
type StepState = { step: PlanStep; state: State };
// An exercise is known by its item and turn, as a plan can hold one twice.
function keyed(steps: StepState[]) {
  const turns = new Map<string, number>();
  return steps.map(({ step, state }) => {
    const turn = (turns.get(step.item) ?? 0) + 1;
    turns.set(step.item, turn);
    return { key: step.item + "|" + turn, state };
  });
}
const better = (a: State, b: State = "Pending") => (rank[a] > rank[b] ? a : b);
// One block on one day, with every plan that counts for it. The plan in use
// always counts. A replaced plan counts when something was done in it, and then
// belongs to the same session, so that no block counts twice. A block that was
// removed is no longer prescribed either, so it counts by the same rule.
export function sessionsOf(records: Rec[], items: Item[], category: Category) {
  const dates = new Map(items.map((i) => [i.id, i.date]));
  const removed = new Set(items.filter((i) => i.removed).map((i) => i.id));
  const library = new Map(
    children(records, "library").map((r) => [r.id, r.body]),
  );
  const logs = new Map(
    children(records, "progress")
      .filter(active)
      .map((r) => [r.id, r]),
  );
  const found = new Map<
    string,
    {
      entry: string;
      day: string;
      // The days on which something was done.
      worked: string[];
      plans: { replaced: boolean; steps: StepState[] }[];
    }
  >();
  for (const plan of children(records, "plan")) {
    const rows = plan.body.steps
      .filter((step) => categoryOf(step, library) === category)
      .map((step) => ({ step, log: logs.get(plan.id + "-" + step.key) }));
    const performed = rows.flatMap(({ log }) =>
      log && happened(log) ? [log.body.day] : [],
    );
    const replaced = !active(plan) || removed.has(plan.body.entry);
    if (!rows.length || (replaced && !performed.length)) continue;
    // A plan follows its block. When the block moved after a replaced plan was
    // made, work done before the new day stays on the day it was done.
    const blockDay = dates.get(plan.body.entry) ?? plan.body.day;
    const day =
      replaced && blockDay && plan.body.day !== blockDay
        ? [...performed, blockDay].sort()[0]
        : blockDay;
    const key = plan.body.entry + "|" + day;
    const session = found.get(key) ?? {
      entry: plan.body.entry,
      day,
      worked: [],
      plans: [],
    };
    session.worked.push(...performed);
    // The plan in use goes first, so that it is the one shown on a tie.
    session.plans[replaced ? "push" : "unshift"]({
      replaced,
      steps: rows.map(({ step, log }) => ({
        step,
        state: log?.body.state ?? "Pending",
      })),
    });
    found.set(key, session);
  }
  return [...found.values()].map(({ entry, day, worked: days, plans }) => {
    // What was skipped or left in a replaced plan is no longer prescribed.
    const carried = new Map<string, State>();
    for (const { replaced, steps } of plans)
      if (replaced)
        for (const { key, state } of keyed(
          steps.filter((s) => worked(s.state)),
        ))
          carried.set(key, better(state, carried.get(key)));
    // Each plan as the states of its exercises. The plan in use takes over what
    // was done in the ones before it.
    const due = new Map(carried);
    const states = plans.map(({ replaced, steps }) =>
      replaced
        ? steps.map((s) => s.state)
        : keyed(steps).map(({ key, state }) => {
            due.set(key, better(state, due.get(key)));
            return better(state, carried.get(key));
          }),
    );
    return {
      entry,
      day,
      worked: days,
      plans: states,
      due: [...due.values()],
    };
  });
}

const results = ["Not logged", "Skipped", "Partial", "Done"] as const;
// The rehab sessions that are due, each shown by the plan that got furthest.
// One is done when every exercise in it is done. Today's session is not due
// while its block and an exercise of it are still open, nor is a later one.
export function rehabSessions(records: Rec[], items: Item[], today: string) {
  const blocks = new Map(items.map((i) => [i.id, i]));
  return sessionsOf(records, items, "Rehab").flatMap(
    ({ entry, day, plans }) => {
      const block = blocks.get(entry);
      // A step to do in any plan of the block, as a new one can take over from
      // one that was skipped.
      const open =
        plans.some((steps) => steps.includes("Pending")) &&
        !block?.removed &&
        (block?.status ?? "Pending") === "Pending";
      const best = plans
        .map((steps) => {
          const done = steps.filter((s) => s === "Done").length;
          const status: (typeof results)[number] =
            done === steps.length
              ? "Done"
              : !done &&
                  (block?.status === "Skipped" ||
                    steps.every((s) => s === "Skipped"))
                ? "Skipped"
                : steps.every((s) => s === "Pending")
                  ? "Not logged"
                  : "Partial";
          return { day, status, done, of: steps.length };
        })
        .reduce((a, b) =>
          results.indexOf(b.status) > results.indexOf(a.status) ? b : a,
        );
      const due =
        day < today || (day === today && (best.status === "Done" || !open));
      return due ? [best] : [];
    },
  );
}

// Prescribed rehab exercises on the days their blocks are on, up to today. An
// exercise that a replaced plan shares with the one in use is due once.
export function adherence(
  records: Rec[],
  items: Item[],
  from: string,
  to: string,
) {
  const count = { prescribed: 0, done: 0, partial: 0, skipped: 0, unlogged: 0 };
  for (const { day, due } of sessionsOf(records, items, "Rehab")) {
    if (!day || day < from || day > to) continue;
    for (const state of due) {
      count.prescribed++;
      if (state === "Done") count.done++;
      else if (state === "Partial") count.partial++;
      else if (state === "Skipped") count.skipped++;
      else count.unlogged++;
    }
  }
  return count;
}
