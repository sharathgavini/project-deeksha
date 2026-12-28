import assert from "node:assert/strict";
import { test } from "node:test";
import type { Item } from "../../../src/contracts/plan.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import { goalProgress } from "../../../web/features/health/goalProgress.ts";
import {
  compareWeeks,
  report,
} from "../../../web/features/progress/progressMetrics.ts";
import { weekProgress } from "../../../web/features/progress/weekProgress.ts";
import { day, monday, shift } from "../../../web/shared/dates.ts";

const today = day();
const start = monday(today);
// Days of the week before, which are all past, and today.
const past = (n: number) => shift(start, n - 7);

type State = "Done" | "Skipped" | null;
// A rehab block of one day with what was logged for each of its exercises.
function session(
  id: string,
  date: string,
  logged: State[],
  status: Item["status"] = "Pending",
) {
  const item: Item = {
    id,
    title: "Rehab",
    area: "Health",
    date,
    time: "18:00",
    status,
    note: "",
    kind: "block",
  };
  const steps = logged.map((_, i) => ({
    key: String(i + 1),
    item: "exercise-" + i,
    title: "Exercise",
    instructions: "",
    link: "",
    amount: "",
    minutes: null,
    category: "Rehab" as const,
  }));
  const row = (kind: string, id: string, parent: string, body: object) =>
    ({ kind, id, parent, body, archived: false }) as Rec;
  const records = [
    row("plan", id + "-plan", "routine", {
      entry: id,
      day: date,
      title: "Rehab",
      objective: "",
      steps,
    }),
    ...logged.flatMap((state, i) =>
      state
        ? [
            row("progress", id + "-plan-" + (i + 1), id + "-plan", {
              step: String(i + 1),
              state,
              actual: "",
              note: "",
              day: date,
            }),
          ]
        : [],
    ),
  ];
  return { item, records };
}
function week(end: string, ...sessions: ReturnType<typeof session>[]) {
  const records = sessions.flatMap((s) => s.records);
  const items = sessions.map((s) => s.item);
  const r = report(records, items, {}, end);
  return { r, records, items, rehab: r.now.rehab };
}
const figures = (rehab: { value: number | null; coverage: string }) => [
  rehab.value,
  rehab.coverage,
];

test("skipped sessions are due, not done and not missing", () => {
  const { rehab } = week(
    today,
    session("done", today, ["Done", "Done"]),
    session("skippedSteps", today, ["Skipped", "Skipped"]),
    session("skippedBlock", today, [null, null], "Skipped"),
    session("open", today, [null, null]),
    session("started", today, ["Done", null]),
  );
  assert.deepEqual(figures(rehab), [33, "1 of 3 due sessions · 2 skipped"]);
});

test("a past session left open is due and missing, and hides nothing", () => {
  const before = session("before", shift(past(0), -7), ["Done"]);
  const { r, records, items, rehab } = week(
    past(6),
    before,
    session("done", past(0), ["Done"]),
    session("open", past(1), [null]),
    session("part", past(2), ["Done", null]),
  );
  assert.deepEqual(figures(rehab), [33, "1 of 3 due sessions · 1 missing"]);
  assert.equal(compareWeeks(r, "rehab"), "Changed");
  const { describe } = weekProgress(r, { records, items, modes: {} });
  assert.match(describe("rehab"), /^33% this week, compared with 100%/);
});

test("the rehab goal counts the sessions that Progress counts as done", () => {
  const { records, items } = week(
    past(6),
    session("done", past(0), ["Done", "Done"]),
    session("part", past(1), ["Done", null]),
  );
  const goal = {
    metric: "Rehab sessions" as const,
    value: 2,
    from: past(0),
    due: "",
    note: "",
  };
  const figure = goalProgress(
    { kind: "goal", id: "g", parent: null, archived: false, body: goal },
    records,
    items,
    past(6),
  );
  assert.equal(figure.actual, 1);
});
