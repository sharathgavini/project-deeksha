// What the Progress views say about one week, worked out from the report. The
// views only show it, so every one of them gives the same answer.
import type { Data } from "../../../src/contracts/plan.ts";
import { measures, type Measure } from "../../../src/contracts/progress.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import { daysBetween, shift } from "../../shared/dates.ts";
import { active, children } from "../../shared/records.ts";
import {
  compareWeeks,
  incomplete,
  format,
  metrics,
  report,
  type Report,
} from "./progressMetrics.ts";

export type ProgressGoal = Rec<"milestone">;
export const goalsIn = (records: Rec[]): ProgressGoal[] =>
  children(records, "milestone").filter(active);

export function weekProgress(
  r: Report,
  { records, items, modes }: Pick<Data, "items" | "modes"> & { records: Rec[] },
) {
  // `end` is today in a week that is still running.
  const { start: week, end } = r;
  const goals = goalsIn(records);
  const goalFor = (m: Measure) =>
    goals.find(
      (g) =>
        g.body.metric === m &&
        (m !== "strength" || g.body.exercise === r.lift?.item),
    );
  // The value a goal is judged by, counted from its start date.
  const point = (g: ProgressGoal) => {
    const { metric, from, exercise } = g.body;
    if (from > end) return null;
    const src =
      metric === "strength" && exercise !== r.lift?.item
        ? report(records, items, modes, end, exercise, r.lifts)
        : r;
    const p = from > week ? src.aggregate(from, end)[metric] : src.now[metric];
    return incomplete(metric, p) ? null : p.value;
  };
  const checks = children(records, "checkin").filter(active);
  const reflection = children(records, "reflection").find(
    (c) => c.body.day === week,
  );
  const entries = items.filter(
    (i) => !i.removed && i.date >= week && i.date <= end,
  );
  const state = (m: Measure) => {
    const g = goalFor(m);
    return compareWeeks(
      r,
      m,
      g && g.body.from <= shift(week, -7) ? g.body.target : undefined,
      g?.body.start,
    );
  };
  function describe(m: Measure) {
    const p = r.now[m],
      b = r.previous[m];
    if (p.value === null) return metrics[m].hint;
    if (incomplete(m, p))
      return p.coverage + ". Change is hidden until missing values are logged.";
    if (b.value === null || incomplete(m, b))
      return "No comparable result for the same days last week.";
    return (
      format(m, p.value) +
      " this week, compared with " +
      format(m, b.value) +
      " for the same days last week." +
      (state(m) === "Reduced week" ? " Includes reduced days." : "")
    );
  }
  const days = daysBetween(week, end) + 1;
  const selected = measures.filter((m) => r.now[m].value !== null);
  const improved = selected.filter((m) => state(m) === "Improved");
  const away = selected.filter((m) => state(m) === "Further away");
  const early = r.now.learning.rows.filter(
    (row) => /^\d\d:/.test(row.text) && row.text.slice(0, 5) < "12:00",
  );
  const late = r.now.learning.rows.filter(
    (row) => /^\d\d:/.test(row.text) && row.text.slice(0, 5) >= "18:00",
  );
  const stats = (rows: typeof early) =>
    rows.filter((row) => row.v === 1).length + " of " + rows.length;
  const nights = r.now.sleep.rows;
  const short = nights.filter((row) => row.v !== null && row.v < 420);
  const lateDays = new Set(
    checks
      .filter((c) => c.body.dayType === "Late meetings")
      .map((c) => c.body.day),
  );
  const afterLate = short.filter((row) =>
    lateDays.has(shift(row.day, -1)),
  ).length;
  const facts: Partial<Record<Measure, string>> = {
    sleep: nights.length
      ? short.length +
        " of " +
        nights.length +
        " nights under 7 hours." +
        (afterLate
          ? " " + afterLate + " followed days marked Late meetings."
          : "")
      : undefined,
    learning:
      early.length && late.length
        ? "Correct before noon on " +
          stats(early) +
          " recalls and after 6 pm on " +
          stats(late) +
          "."
        : undefined,
    rehab: r.now.rehab.rows.length
      ? r.now.rehab.rows.filter((row) => row.text.startsWith("Partial"))
          .length +
        " partial sessions and " +
        r.now.rehab.missing +
        " without a log."
      : undefined,
    protein:
      r.now.protein.value !== null
        ? "Only days marked fully logged with complete protein values and a target count."
        : undefined,
    weight:
      r.now.weight.value !== null
        ? r.now.weight.rows.length +
          " of " +
          days +
          " days recorded. Each day contributes one reading."
        : undefined,
  };
  const weeklyTarget = children(records, "weeklyTarget").find(
    (t) => t.body.day === week && !t.archived,
  );
  const targets = measures.flatMap((metric) => {
    const target = weeklyTarget?.body.targets[metric];
    if (target === undefined) return [];
    const point = r.now[metric];
    const matching =
      metric !== "strength" || weeklyTarget?.body.exercise === r.lift?.item;
    return [
      {
        metric,
        target,
        actual: matching ? point.value : null,
        unit: metrics[metric].unit,
        coverage: matching ? point.coverage : "Select the saved exercise",
        exercise:
          metric === "strength" ? weeklyTarget?.body.exercise : undefined,
      },
    ];
  });
  // What Export week saves.
  const weeklyNote = {
    week,
    end,
    minimum: r.minimum,
    recovery: r.recovery,
    metrics: r.now,
    targets,
    previous: r.previous,
    goals: goals.map((g) => ({ ...g.body, actual: point(g) })),
    agenda: entries.map(({ title, status, date, timing }) => ({
      title,
      status,
      date,
      timing,
    })),
    reflection: reflection?.body.note ?? "",
  };
  // 0 is missing, 1 to 6 go from furthest to closest within the eight weeks.
  const heat = (m: Measure, v: number | null) => {
    if (v === null) return 0;
    const a = r.weeks.flatMap((w) =>
      w[m].value === null ? [] : [w[m].value!],
    );
    const g = goalFor(m)?.body;
    const descending = g ? g.target < g.start : false;
    return (
      1 +
      Math.round(
        (5 * (descending ? Math.max(...a) - v : v - Math.min(...a))) /
          Math.max(metrics[m].minimumSpan, Math.max(...a) - Math.min(...a)),
      )
    );
  };
  return {
    r,
    week,
    end,
    days,
    goals,
    goalFor,
    point,
    checks,
    reflection,
    entries,
    state,
    describe,
    facts,
    selected,
    improved,
    away,
    weeklyNote,
    weeklyTarget,
    heat,
  };
}
export type WeekProgress = ReturnType<typeof weekProgress>;
