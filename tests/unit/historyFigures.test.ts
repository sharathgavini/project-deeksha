// Figures of two made-up years as the app gave them when it still loaded all of
// an account at once. They were written down then, so a change to a calculation
// shows here even when it changes the same way everywhere.
import assert from "node:assert/strict";
import { mock, test } from "node:test";
import type { Category } from "../../src/contracts/exercises.ts";
import { goalMetrics } from "../../src/contracts/health.ts";
import { measures } from "../../src/contracts/progress.ts";
import { stepProgress } from "../../web/features/agenda/routines.ts";
import { appointments } from "../../web/features/career/applications.ts";
import { sleepAverage, trend } from "../../web/features/health/averages.ts";
import { goalProgress } from "../../web/features/health/goalProgress.ts";
import { ftpOn, rideProgress } from "../../web/features/health/rideFigures.ts";
import { adherence, exercises } from "../../web/features/health/sessions.ts";
import { dueOf } from "../../web/features/learn/schedule.ts";
import { dayFood } from "../../web/features/nutrition/intake.ts";
import { report } from "../../web/features/progress/progressMetrics.ts";
import { active, children } from "../../web/shared/records.ts";
import { edgeLibrary, edgesOf } from "../fixtures/historyEdges.ts";
import { yearsOf } from "../fixtures/years.ts";

const end = "2026-03-18";
mock.timers.enable({ apis: ["Date"], now: Date.parse(end + "T06:30:00Z") });
const years = yearsOf({ years: 2, end });
const edges = edgesOf("2025-01-06");
const records = [...years.records, ...edgeLibrary(), ...edges.records];
const items = [...years.items, ...edges.items];
const modes = { ...years.modes, ...edges.modes };

const weekOn = (last: string) => {
  const r = report(records, items, modes, last);
  return [
    r.lift?.item,
    r.minimum,
    r.recovery,
    ...measures.map((m) => [m, r.now[m].value, r.now[m].coverage]),
  ];
};
const names = (category: Category) =>
  exercises(records, category).map((e) => [
    e.item,
    e.sessions.length,
    e.logs.length,
    e.logs[0].body.day,
  ]);
const eaten = (day: string) => {
  const { eaten: all, planned, water, target } = dayFood(records, day);
  return [all.kcal, all.protein, planned.kcal, water, target?.body.kcal];
};
const recalls = () => {
  const due = children(records, "topic")
    .filter(active)
    .map((t) => dueOf(records, t));
  return [due.length, due.filter((d) => d && d <= end).length];
};
const count = (texts: Map<string, string>, start: string) =>
  [...texts.values()].filter((t) => t.startsWith(start)).length;
const goals = () =>
  goalMetrics.map((metric) => {
    const goal = { metric, value: 1, from: "2025-01-01", due: "", note: "" };
    const { actual, missing } = goalProgress(
      { kind: "goal", id: "goal", parent: null, archived: false, body: goal },
      records,
      items,
      end,
    );
    return [metric, actual, missing];
  });

test("Progress keeps its figures of a running, a past and an edge week", () => {
  assert.deepEqual(weekOn(end), [
    "goblet-squat",
    0,
    1,
    ["weight", 74.1, "1 weigh-ins"],
    ["cycling", null, "0 rides · 1 missing"],
    ["strength", 22.5, "1 sessions"],
    ["rehab", 100, "1 of 1 due sessions"],
    ["protein", null, "0 of 0 fully logged days · 1 missing"],
    ["sleep", 466, "3 nights"],
    ["learning", 88, "7 of 8 recalls"],
    ["career", null, "0 applications"],
    ["focus", 8.3, "3 blocks"],
    ["creative", null, "0 blocks · 3 missing"],
    ["life", 78, "3 updates"],
  ]);
  assert.deepEqual(weekOn("2025-08-31"), [
    "goblet-squat",
    0,
    0,
    ["weight", 73.4, "5 weigh-ins"],
    ["cycling", 66, "3 rides"],
    ["strength", 50, "1 sessions"],
    ["rehab", 0, "0 of 3 due sessions · 1 skipped"],
    ["protein", 0, "0 of 2 fully logged days · 1 missing"],
    ["sleep", 419, "6 nights"],
    ["learning", 86, "19 of 22 recalls"],
    ["career", 1, "1 applications"],
    ["focus", 19.3, "7 blocks"],
    ["creative", null, "0 blocks · 7 missing"],
    ["life", 72, "5 updates"],
  ]);
  assert.deepEqual(weekOn("2025-01-12"), [
    "goblet-squat",
    1,
    1,
    ["weight", 73.7, "3 weigh-ins"],
    ["cycling", 84, "3 rides · 2 missing"],
    ["strength", 42.5, "3 sessions"],
    ["rehab", 14, "1 of 7 due sessions · 1 skipped · 1 missing"],
    ["protein", 100, "1 of 1 fully logged days · 1 missing"],
    ["sleep", 432, "6 nights"],
    ["learning", 92, "23 of 25 recalls"],
    ["career", 1, "1 applications"],
    ["focus", 20.5, "10 blocks"],
    ["creative", 1.3, "3 blocks · 7 missing"],
    ["life", 71, "6 updates"],
  ]);
});

test("Health, Food and Learn keep their figures", () => {
  assert.deepEqual(names("Gym"), [
    ["goblet-squat", 232, 249, "2026-03-18"],
    ["romanian-deadlift", 225, 225, "2026-03-18"],
    ["bench-press", 219, 219, "2026-03-18"],
    ["seated-row", 221, 221, "2026-03-18"],
    ["overhead-press", 219, 219, "2026-03-18"],
    ["lat-pulldown", 181, 181, "2026-03-18"],
    ["calf-raise", 48, 48, "2026-03-18"],
    ["split-squat", 120, 120, "2026-03-08"],
    ["dip", 2, 2, "2025-01-09"],
    ["press", 10, 10, "2025-01-08"],
    ["row", 3, 3, "2025-01-06"],
    ["swing", 1, 1, "2025-01-05"],
  ]);
  assert.deepEqual(names("Rehab"), [
    ["glute-bridge", 184, 197, "2026-03-17"],
    ["clamshell", 191, 191, "2026-03-17"],
    ["bird-dog", 190, 190, "2026-03-17"],
    ["side-plank", 181, 181, "2026-03-17"],
    ["straight-leg-raise", 176, 176, "2026-03-17"],
    ["bridge", 10, 10, "2025-01-08"],
    ["clam", 3, 3, "2025-01-06"],
    ["press", 1, 1, "2025-01-05"],
  ]);
  assert.deepEqual(adherence(records, items, "2026-02-19", end), {
    prescribed: 60,
    done: 35,
    partial: 6,
    skipped: 8,
    unlogged: 11,
  });
  assert.deepEqual(sleepAverage(records, end), { minutes: 430, nights: 7 });
  assert.deepEqual(
    trend(records, end).map((d) => d.km),
    [21, null, 19, null, null, null, null],
  );
  assert.deepEqual(
    [ftpOn(records, "2025-01-06"), ftpOn(records, end)],
    [241, 191],
  );
  assert.deepEqual(goals(), [
    ["Ride distance", null, 1],
    ["Ride time", 61, 0],
    ["Rides", 1, 0],
    ["Gym sessions", 1, 0],
    ["Rehab sessions", 1, 0],
    ["Sleep", 466, 0],
    ["FTP", 191, 0],
  ]);
  assert.deepEqual(eaten(end), [
    { value: 2539.8, missing: 1 },
    { value: 132.8, missing: 1 },
    { value: 1105.9, missing: 0 },
    { value: 2000, missing: 0 },
    2400,
  ]);
  assert.deepEqual(eaten("2025-01-06"), [
    { value: 2030.9, missing: 0 },
    { value: 108.5, missing: 1 },
    { value: 1485.9, missing: 0 },
    { value: 1500, missing: 0 },
    2100,
  ]);
  // F17 brings 396 previously finished topics back for maintenance.
  assert.deepEqual(recalls(), [660, 567]);
  const steps = stepProgress(records);
  assert.deepEqual(
    [steps.size, count(steps, "0 of"), count(steps, "5 of 5")],
    [771, 260, 42],
  );
  const rides = rideProgress(records);
  assert.deepEqual([count(rides, "Rode"), count(rides, "Target")], [222, 69]);
  assert.deepEqual(appointments(records).length, 17);
});
