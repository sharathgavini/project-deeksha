// Training, rehab and sleep figures. Everything here is worked out from what
// was recorded. A missing value stays null and is never counted as zero.
import {
  active,
  children,
  type Bodies,
  type Category,
  type PlanStep,
  type Rec,
  type SetLog,
} from "./track.ts";
import type { Item } from "./plan.ts";
import { monday, shift } from "./week.ts";

const tidy = (n: number) => Math.round(n * 100) / 100;
const plural = (n: number, word: string) =>
  `${n} ${word}${Math.abs(n) === 1 ? "" : "s"}`;
export const hours = (minutes: number) =>
  [
    minutes >= 60 && Math.floor(minutes / 60) + " h",
    (minutes % 60 || minutes < 60) && (minutes % 60) + " min",
  ]
    .filter(Boolean)
    .join(" ");

type Riding = Pick<Bodies["ride"], "km" | "minutes" | "power">;
export const rideText = ({ km, minutes, power }: Riding) =>
  [
    km !== null && km + " km",
    minutes !== null && hours(minutes),
    power !== null && power + " W",
  ]
    .filter(Boolean)
    .join(" · ");
export const speed = ({ km, minutes }: Riding) =>
  km === null || !minutes ? null : Math.round((km / minutes) * 600) / 10;

const signed = (n: number) => (n > 0 ? "+" : "−") + Math.abs(n);
// How a ride compares with its target, for the figures both have.
export function againstTarget(ride: Riding, target: Riding) {
  const parts = (["km", "minutes", "power"] as const).flatMap((key) => {
    const [is, aim] = [ride[key], target[key]];
    if (is === null || aim === null) return [];
    const unit = { km: "km", minutes: "min", power: "W" }[key];
    const by = tidy(is - aim);
    return [by ? `${signed(by)} ${unit}` : `on target for ${unit}`];
  });
  return parts.join(", ");
}

// The FTP in force on a day.
export const ftpOn = (records: Rec[], day: string) =>
  children(records, "ftp")
    .filter((r) => active(r) && r.body.day <= day)
    .reduce<Rec<"ftp"> | undefined>(
      (last, r) => (last && last.body.day > r.body.day ? last : r),
      undefined,
    )?.body.watts ?? null;
// Average power as a share of FTP, in percent.
export function intensity(
  records: Rec[],
  ride: Pick<Bodies["ride"], "power" | "day">,
) {
  const ftp = ftpOn(records, ride.day);
  return ftp === null || ride.power === null
    ? null
    : Math.round((ride.power / ftp) * 100);
}

const total = (values: (number | null)[]) => {
  const known = values.filter((v) => v !== null);
  return known.length ? tidy(known.reduce((sum, v) => sum + v, 0)) : null;
};
const between = <K extends "ride" | "sleep">(
  records: Rec[],
  kind: K,
  from: string,
  to: string,
) =>
  (children(records, kind) as Rec<"ride" | "sleep">[])
    .filter((r) => active(r) && r.body.day >= from && r.body.day <= to)
    .map((r) => r.body) as Bodies[K][];
// Seven days up to and including this one.
export const trend = (records: Rec[], end: string) =>
  Array.from({ length: 7 }, (_, i) => {
    const day = shift(end, i - 6);
    const rides = between(records, "ride", day, day);
    return { day, km: total(rides.map((r) => r.km)), rides: rides.length };
  });
export function sleepAverage(records: Rec[], end: string, from?: string) {
  const nights = between(records, "sleep", from ?? shift(end, -6), end);
  const sum = total(nights.map((n) => n.minutes));
  return {
    minutes: sum === null ? null : Math.round(sum / nights.length),
    nights: nights.length,
  };
}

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
const happened = (r: Rec<"progress">) =>
  active(r) && ["Done", "Partial"].includes(r.body.state);

// Every logged step with its plan, latest first. Replaced plans keep theirs.
function history(records: Rec[]) {
  const plans = new Map(children(records, "plan").map((p) => [p.id, p]));
  const items = new Map(
    children(records, "library").map((r) => [r.id, r.body]),
  );
  return children(records, "progress")
    .filter(happened)
    .flatMap((log) => {
      const plan = plans.get(log.parent!);
      const step = plan?.body.steps.find((s) => s.key === log.body.step);
      return plan && step ? [{ log, plan, step }] : [];
    })
    .map((row) => ({ ...row, category: categoryOf(row.step, items) }))
    .reverse()
    .sort((a, b) => b.log.body.day.localeCompare(a.log.body.day));
}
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

// The last time this exercise was done in another session, up to a day.
export const lastSession = (
  records: Rec[],
  plan: Rec<"plan">,
  step: PlanStep,
  until: string,
) =>
  history(records).find(
    (h) =>
      h.step.item === step.item &&
      h.plan.id !== plan.id &&
      h.log.body.day <= until,
  )?.log;

const kg = (set: SetLog) =>
  set.load === null ? null : set.load * (set.unit === "lb" ? 0.45359237 : 1);
// Only what both sessions recorded for every set is compared, except the top
// load, which needs one on each side.
export function changeText(now: SetLog[], before: SetLog[]) {
  const top = (sets: SetLog[]) => {
    const loads = sets.map(kg).filter((v) => v !== null);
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

// Exercises with something logged, and their sessions from the latest back.
export function exercises(records: Rec[], category: Category) {
  const names = new Map(
    children(records, "library").map((r) => [r.id, r.body.title]),
  );
  const found = new Map<
    string,
    { item: string; title: string; sessions: Rec<"progress">[] }
  >();
  for (const { log, step, category: own } of history(records)) {
    if (own !== category) continue;
    const entry = found.get(step.item) ?? {
      item: step.item,
      title: names.get(step.item) ?? step.title,
      sessions: [],
    };
    entry.sessions.push(log);
    found.set(step.item, entry);
  }
  // The latest first, and in the order of the routine within a day.
  const at = (e: { sessions: Rec<"progress">[] }) => e.sessions[0].body;
  return [...found.values()].sort(
    (a, b) =>
      at(b).day.localeCompare(at(a).day) ||
      Number(at(a).step) - Number(at(b).step),
  );
}

// Prescribed rehab exercises on the days their blocks are on, up to today.
export function adherence(
  records: Rec[],
  items: Item[],
  from: string,
  to: string,
) {
  const dates = new Map(items.map((i) => [i.id, i.date]));
  const library = new Map(
    children(records, "library").map((r) => [r.id, r.body]),
  );
  const logs = new Map(
    children(records, "progress").map((r) => [r.id, r.body.state]),
  );
  const count = { prescribed: 0, done: 0, partial: 0, skipped: 0, unlogged: 0 };
  for (const plan of children(records, "plan").filter(active)) {
    const date = dates.get(plan.body.entry) ?? plan.body.day;
    if (!date || date < from || date > to) continue;
    for (const step of plan.body.steps) {
      if (categoryOf(step, library) !== "Rehab") continue;
      const state = logs.get(plan.id + "-" + step.key);
      count.prescribed++;
      if (state === "Done") count.done++;
      else if (state === "Partial") count.partial++;
      else if (state === "Skipped") count.skipped++;
      else count.unlogged++;
    }
  }
  return count;
}

export const goalUnit = {
  "Ride distance": "km a week",
  "Ride time": "min a week",
  Rides: "rides a week",
  "Gym sessions": "sessions a week",
  "Rehab sessions": "sessions a week",
  Sleep: "min a night",
  FTP: "W",
} as const;
// This week from Monday or from the day the goal starts, or the FTP in force.
// `missing` counts rides that lack the figure the goal needs. A goal that has
// not started has no progress.
export function goalProgress(
  { body: goal }: Rec<"goal">,
  records: Rec[],
  today: string,
) {
  if (goal.from > today) return { actual: null, missing: 0, reached: false };
  const start = [monday(today), goal.from].sort()[1];
  const rides = between(records, "ride", start, today);
  const sessions = (category: Category) =>
    new Set(
      history(records)
        .filter(
          (h) =>
            h.category === category &&
            h.log.body.day >= start &&
            h.log.body.day <= today,
        )
        .map((h) => h.plan.id),
    ).size || null;
  const figure = (key: "km" | "minutes") => ({
    actual: total(rides.map((r) => r[key])),
    missing: rides.filter((r) => r[key] === null).length,
  });
  const { actual, missing } = {
    "Ride distance": () => figure("km"),
    "Ride time": () => figure("minutes"),
    Rides: () => ({ actual: rides.length || null, missing: 0 }),
    "Gym sessions": () => ({ actual: sessions("Gym"), missing: 0 }),
    "Rehab sessions": () => ({ actual: sessions("Rehab"), missing: 0 }),
    Sleep: () => ({
      actual: sleepAverage(records, today, start).minutes,
      missing: 0,
    }),
    FTP: () => ({ actual: ftpOn(records, today), missing: 0 }),
  }[goal.metric]();
  return { actual, missing, reached: actual !== null && actual >= goal.value };
}

// Target and rides for each block that has any.
export function rideProgress(records: Rec[]) {
  const text = new Map<string, string>();
  for (const t of children(records, "rideTarget").filter(active))
    text.set(t.body.entry, "Target " + rideText(t.body));
  const ridden = new Map<string, string[]>();
  for (const { body } of children(records, "ride").filter(active))
    if (body.entry)
      ridden.set(body.entry, [
        ...(ridden.get(body.entry) ?? []),
        rideText(body),
      ]);
  for (const [entry, rides] of ridden)
    text.set(entry, "Rode " + rides.join(", then "));
  return text;
}

export const symptomText = (b: Bodies["symptom"]) =>
  [
    b.area,
    b.type,
    b.severity === null ? "not rated" : `${b.severity} of 10`,
    b.when,
  ]
    .filter(Boolean)
    .join(" · ");
