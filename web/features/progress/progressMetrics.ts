import type { Data, Item } from "../../../src/contracts/plan.ts";
import type { GarminCyclingDay } from "../../../src/contracts/garmin.ts";
import { measures, type Measure } from "../../../src/contracts/progress.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import { day, monday, shift } from "../../shared/dates.ts";
import { active, children } from "../../shared/records.ts";
import {
  exercises,
  kilograms,
  rehabSessions,
  summaries,
} from "../health/sessions.ts";
import { targetOn, totalOf } from "../nutrition/intake.ts";

// How each measure is shown.
type Metric = {
  name: string;
  measure: string;
  unit: string;
  // The least range a chart shows, so small changes never look large.
  minimumSpan: number;
  // What to log when there is no value yet.
  hint: string;
};
export const metrics: Record<Measure, Metric> = {
  weight: {
    name: "Body weight",
    measure: "Weekly average",
    unit: "kg",
    minimumSpan: 3,
    hint: "Add a weight in Daily check-in.",
  },
  cycling: {
    name: "Cycling",
    measure: "Ride distance",
    unit: "km",
    minimumSpan: 40,
    hint: "Record distance in Health → Rides.",
  },
  strength: {
    name: "Strength",
    measure: "Top load",
    unit: "kg",
    minimumSpan: 10,
    hint: "Log a gym set with a load.",
  },
  rehab: {
    name: "Rehab",
    measure: "Sessions completed",
    unit: "%",
    minimumSpan: 30,
    hint: "Attach a rehab routine and log its steps.",
  },
  protein: {
    name: "Nutrition",
    measure: "Protein target met",
    unit: "%",
    minimumSpan: 30,
    hint: "Set a protein target, log food and mark the day fully logged.",
  },
  sleep: {
    name: "Sleep",
    measure: "Nightly average",
    unit: "min",
    minimumSpan: 60,
    hint: "Log nights in Health → Sleep.",
  },
  learning: {
    name: "Learning",
    measure: "Recall accuracy",
    unit: "%",
    minimumSpan: 20,
    hint: "Complete a recall in Learn.",
  },
  career: {
    name: "Career",
    measure: "Applications reaching interview",
    unit: "",
    minimumSpan: 4,
    hint: "Move an application to Interviewing in Career.",
  },
  focus: {
    name: "Focus",
    measure: "Focused time",
    unit: "h",
    minimumSpan: 5,
    hint: "Edit a timed block, enter actual minutes and mark focused time.",
  },
  creative: {
    name: "Creative work",
    measure: "Time creating",
    unit: "h",
    minimumSpan: 4,
    hint: "Enter actual minutes on a timed Create block.",
  },
  life: {
    name: "Life",
    measure: "Project completion",
    unit: "%",
    minimumSpan: 20,
    hint: "Record your project percentage in Daily check-in.",
  },
};
const round = (v: number) => Math.round(v * 10) / 10;
export const fraction = (start: number, target: number, value: number) =>
  target === start
    ? null
    : Math.floor((100 * (value - start)) / (target - start) + 1e-8);
export function format(key: Measure, n: number | null) {
  if (n === null) return "No data";
  if (key === "sleep")
    return Math.floor(n / 60) + "h " + Math.round(n % 60) + "m";
  const unit = metrics[key].unit;
  return n + (unit === "%" || !unit ? "" : " ") + unit;
}
type Row = { day: string; text: string; v: number | null };
type Point = {
  value: number | null;
  rows: Row[];
  missing: number;
  coverage: string;
};
export type Week = Record<Measure, Point>;
// Exercises that ever had a load, from the latest back.
export type Lift = { item: string; title: string };
export const liftsFrom = (list: (Lift & { loaded: boolean })[]): Lift[] =>
  list.filter((e) => e.loaded).map(({ item, title }) => ({ item, title }));

export function monthStart(end: string, offset: number) {
  const date = new Date(end.slice(0, 7) + "-01T00:00:00Z");
  date.setUTCMonth(date.getUTCMonth() + offset);
  return date.toISOString().slice(0, 10);
}

// Load the selected eight weeks or twelve months ending on `end`. The lifts
// are of all the years, so they are given when the records do not go that far.
export function report(
  records: Rec[],
  items: Item[],
  modes: Data["modes"],
  end: string,
  exercise?: string,
  lifts = liftsFrom(summaries(records, "Gym")),
  monthly = false,
  garminRides: GarminCyclingDay[] = [],
) {
  const start = monday(end),
    earliest = monthly ? monthStart(end, -11) : shift(start, -49);
  const lines = Object.fromEntries(
    measures.map((k) => [k, []]),
  ) as unknown as Record<Measure, Row[]>;
  function add(k: Measure, d: string, v: number | null, text: string) {
    if (d >= earliest && d <= end) lines[k].push({ day: d, v, text });
  }
  const live = records.filter(active);
  const manualRideDays = new Set<string>();
  for (const { body: b } of children(live, "ride")) {
    manualRideDays.add(b.day);
    add(
      "cycling",
      b.day,
      b.km,
      b.km === null ? "Distance missing" : b.km + " km",
    );
  }
  for (const g of garminRides) {
    if (manualRideDays.has(g.day)) continue;
    add(
      "cycling",
      g.day,
      g.km,
      g.km === null ? "Distance missing" : g.km + " km",
    );
  }
  for (const { body: b } of children(live, "sleep"))
    add("sleep", b.day, b.minutes, format("sleep", b.minutes));
  for (const { body: b } of children(live, "log"))
    if (b.type === "Recall")
      add(
        "learning",
        b.day,
        Number(b.passed),
        [b.time, b.direction, b.passed ? "Passed" : "Missed"]
          .filter(Boolean)
          .join(" · "),
      );
  const stages = new Map<string, string>();
  for (const r of children(live, "stage"))
    if (
      r.body.stage === "Interviewing" &&
      r.parent &&
      (!stages.has(r.parent) || stages.get(r.parent)! > r.body.day)
    )
      stages.set(r.parent, r.body.day);
  for (const [id, d] of stages) {
    const app = children(live, "application").find((a) => a.id === id);
    if (app) add("career", d, 1, app.body.channel + " · First interview stage");
  }
  const lift =
    lifts.find((l) => l.item === exercise) ??
    (!exercise ? lifts[0] : undefined);
  // Takes every record, since a replaced plan keeps the work done in it.
  const lifted = exercises(records, "Gym").find((e) => e.item === lift?.item);
  for (const logs of lifted?.sessions ?? []) {
    const sets = logs
      .flatMap((s) => s.body.sets ?? [])
      .filter((x) => x.load !== null);
    const top = sets.length
      ? Math.max(...sets.map((x) => kilograms(x)!))
      : null;
    add(
      "strength",
      logs[0].body.day,
      top,
      sets.length
        ? sets
            .map(
              (x) =>
                (x.reps === null ? "" : x.reps + " × ") + x.load + " " + x.unit,
            )
            .join(", ")
        : "Load missing",
    );
  }
  // A block with a replaced plan is one session, shown by the plan that got
  // furthest. A missing one is due too, so it counts against the figure.
  for (const x of rehabSessions(records, items, day()))
    add(
      "rehab",
      x.day,
      x.status === "Not logged" ? null : Number(x.status === "Done"),
      x.status + " · " + x.done + " of " + x.of + " exercises",
    );
  const foods = children(live, "food");
  for (const { body: b } of children(live, "checkin")) {
    if (b.day < earliest || b.day > end) continue;
    if (b.kg !== null) add("weight", b.day, b.kg, b.kg + " kg");
    if (b.life !== null) add("life", b.day, b.life, b.life + "%");
    if (b.foodComplete) {
      const sum = totalOf(
        foods.filter((f) => f.body.day === b.day).map((f) => f.body),
      ).protein;
      const goal = targetOn(live, b.day)?.body.protein;
      const ok = sum.value !== null && !sum.missing && goal != null;
      add(
        "protein",
        b.day,
        ok ? Number(sum.value! >= goal!) : null,
        ok
          ? round(sum.value!) + " of " + goal + " g"
          : "Missing protein values or target",
      );
    }
  }
  for (const i of items)
    if (i.timing && !i.removed) {
      const value = i.timing.actual;
      const text =
        i.title +
        " · " +
        (value === undefined ? "Actual time missing" : value + " min") +
        " / " +
        i.timing.minutes +
        " planned";
      if (i.timing.focused) add("focus", i.date, value ?? null, text);
      if (i.area === "Create") add("creative", i.date, value ?? null, text);
    }
  const percent = ["learning", "protein", "rehab"];
  function aggregate(from: string, to: string): Week {
    return Object.fromEntries(
      measures.map((key) => {
        const rows = lines[key]
          .filter((r) => r.day >= from && r.day <= to)
          .sort((a, b) => a.day.localeCompare(b.day));
        const vs = rows.flatMap((r) => (r.v === null ? [] : [r.v])),
          n = vs.length,
          sum = vs.reduce((a, b) => a + b, 0),
          missing = rows.length - n;
        const skipped = rows.filter((r) => r.text.startsWith("Skipped")).length;
        const value = !(key === "rehab" ? rows.length : n)
          ? null
          : percent.includes(key)
            ? Math.round((100 * sum) / (key === "rehab" ? rows.length : n))
            : key === "sleep"
              ? Math.round(sum / n)
              : key === "weight"
                ? round(sum / n)
                : key === "life"
                  ? vs[n - 1]
                  : key === "strength"
                    ? round(Math.max(...vs))
                    : key === "focus" || key === "creative"
                      ? round(sum / 60)
                      : round(sum);
        const noun =
          (
            {
              weight: "weigh-ins",
              sleep: "nights",
              cycling: "rides",
              strength: "sessions",
              career: "applications",
              life: "updates",
            } as Record<string, string>
          )[key] ?? "blocks";
        const coverage = percent.includes(key)
          ? sum +
            " of " +
            (key === "rehab" ? rows.length : n) +
            " " +
            (
              {
                protein: "fully logged days",
                learning: "recalls",
                rehab: "due sessions",
              } as Record<string, string>
            )[key]
          : n + " " + noun;
        return [
          key,
          {
            value,
            rows,
            missing,
            coverage:
              coverage +
              (key === "rehab" && skipped ? " · " + skipped + " skipped" : "") +
              (missing ? " · " + missing + " missing" : ""),
          },
        ];
      }),
    ) as Week;
  }
  const starts = monthly
    ? Array.from({ length: 12 }, (_, i) => monthStart(end, i - 11))
    : Array.from({ length: 8 }, (_, i) => shift(start, 7 * (i - 7)));
  const ends = starts.map((_, i) =>
    starts[i + 1] ? shift(starts[i + 1], -1) : end,
  );
  const weeks = starts.map((d, i) => aggregate(d, ends[i]));
  const count = (mode: string) =>
    Object.entries(modes).filter(
      ([d, m]) => d >= start && d <= end && m === mode,
    ).length;
  return {
    start,
    end,
    starts,
    weeks,
    ends,
    monthly,
    now: monthly ? aggregate(start, end) : weeks[7],
    previous: aggregate(shift(start, -7), shift(end, -7)),
    minimum: count("Minimum"),
    recovery: count("Recovery"),
    lifts,
    lift,
    aggregate,
  };
}
export type Report = ReturnType<typeof report>;
// Missing values hide a change and a goal, as the figure would be of less than
// the whole week. A rehab figure is out of every session that was due.
export const incomplete = (k: Measure, p: { missing: number }) =>
  k !== "rehab" && p.missing > 0;
export function compareWeeks(
  r: Report,
  k: Measure,
  target?: number,
  baseline?: number,
) {
  const a = r.now[k],
    b = r.previous[k];
  if (
    a.value === null ||
    b.value === null ||
    incomplete(k, a) ||
    incomplete(k, b)
  )
    return "Not enough data";
  if (
    (r.minimum || r.recovery) &&
    ["cycling", "focus", "creative", "strength", "rehab"].includes(k)
  )
    return "Reduced week";
  if (a.value === b.value) return "About the same";
  if (target === undefined) return "Changed";
  const remaining = (v: number) =>
    baseline === undefined
      ? Math.abs(v - target)
      : Math.max(0, (target - v) * Math.sign(target - baseline));
  const gain = remaining(b.value) - remaining(a.value);
  return gain > 0 ? "Improved" : gain < 0 ? "Further away" : "About the same";
}
