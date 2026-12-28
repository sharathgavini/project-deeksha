import assert from "node:assert/strict";
import { test } from "node:test";
import type { Item } from "../../src/contracts/plan.ts";
import { validChanges, type Rec } from "../../src/contracts/records.ts";
import { stepProgress } from "../../web/features/agenda/routines.ts";
import { goalProgress } from "../../web/features/health/goalProgress.ts";
import {
  adherence,
  exercises,
  lastSession,
} from "../../web/features/health/sessions.ts";
import { report } from "../../web/features/progress/progressMetrics.ts";
import { weekProgress } from "../../web/features/progress/weekProgress.ts";
import { shift } from "../../web/shared/dates.ts";
import { lifted, logsOf, planOf, session } from "../fixtures/replaced.ts";

const wednesday = "2026-12-23";
const monday = shift(wednesday, -2);
const block = session("block", monday);

// What each screen says about this week, from the same records.
function figures(records: Rec[], items: Item[] = [block]) {
  assert(validChanges(records));
  const week = report(records, items, {}, wednesday);
  const goal = (metric: "Gym sessions" | "Rehab sessions") =>
    goalProgress(
      {
        kind: "goal",
        id: "goal",
        parent: null,
        archived: false,
        body: { metric, value: 1, from: "", due: "", note: "" },
      },
      records,
      items,
      wednesday,
    ).actual;
  const { metrics } = weekProgress(week, {
    records,
    items,
    modes: {},
  }).weeklyNote;
  assert.deepEqual(metrics.strength, week.now.strength);
  assert.deepEqual(metrics.rehab, week.now.rehab);
  return {
    strength: metrics.strength,
    rehab: metrics.rehab,
    gymSessions: goal("Gym sessions"),
    rehabSessions: goal("Rehab sessions"),
    health: adherence(records, items, monday, wednesday),
  };
}
const sessions = (rows: { day: string; text: string }[]) =>
  rows.map((r) => [r.day, r.text]);

test("a lift counts everywhere after its plan is replaced", () => {
  const old = planOf("old", block, "Gym", ["press"], true);
  const next = planOf("next", block, "Gym", ["row"]);
  const records = [old, next, ...logsOf(old, monday, [{ sets: lifted(60) }])];
  assert.equal(exercises(records, "Gym").length, 1);
  const { strength, gymSessions } = figures(records);
  assert.equal(strength.value, 60);
  assert.equal(strength.coverage, "1 sessions");
  assert.equal(gymSessions, 1);
  // It is also the lift that a strength goal can choose.
  assert.equal(report(records, [], {}, wednesday).lifts[0]?.item, "press");
});

test("logging a replacement as well stays one session for its block", () => {
  const old = planOf("old", block, "Gym", ["press"], true);
  const next = planOf("next", block, "Gym", ["press"]);
  const records = [
    old,
    next,
    ...logsOf(old, monday, [{ sets: lifted(60) }]),
    ...logsOf(next, monday, [{ sets: lifted(50) }]),
  ];
  const { strength, gymSessions } = figures(records);
  const [press] = exercises(records, "Gym");
  assert.deepEqual([press.sessions.length, press.logs.length], [1, 2]);
  assert.equal(strength.value, 60);
  assert.equal(strength.coverage, "1 sessions");
  assert.equal(gymSessions, 1);
});

test("a block that moved before its plan was replaced holds two sessions", () => {
  // Done on Monday, then moved to Wednesday, given a new plan and done again.
  for (const category of ["Gym", "Rehab"] as const) {
    const old = planOf("old", block, category, ["press"], true);
    const moved = { ...block, date: wednesday };
    const next = planOf("next", moved, category, ["press"]);
    const result = figures(
      [
        old,
        next,
        ...logsOf(old, monday, [{ sets: lifted(60) }]),
        ...logsOf(next, wednesday, [{ sets: lifted(50) }]),
      ],
      [moved],
    );
    if (category === "Gym") {
      assert.equal(result.gymSessions, 2);
      assert.equal(result.strength.coverage, "2 sessions");
      continue;
    }
    assert.equal(result.rehabSessions, 2);
    assert.deepEqual(sessions(result.rehab.rows), [
      [monday, "Done · 1 of 1 exercises"],
      [wednesday, "Done · 1 of 1 exercises"],
    ]);
    assert.equal(result.health.done, 2);
  }
});

test("finished rehab stays finished when its plan is replaced", () => {
  const old = planOf("old", block, "Rehab", ["bridge", "clam"], true);
  const next = planOf("next", block, "Rehab", ["bridge", "squat"]);
  const done = [old, next, ...logsOf(old, monday, [{}, {}])];
  const { rehab, rehabSessions, health } = figures(done);
  assert.deepEqual(sessions(rehab.rows), [[monday, "Done · 2 of 2 exercises"]]);
  assert.equal(rehab.value, 100);
  assert.equal(rehab.coverage, "1 of 1 due sessions");
  assert.equal(rehabSessions, 1);
  // The bridge was prescribed twice for this block and is due once.
  assert.deepEqual(health, {
    prescribed: 3,
    done: 2,
    partial: 0,
    skipped: 0,
    unlogged: 1,
  });
  // Doing the new plan too is still one session.
  const both = figures([...done, ...logsOf(next, monday, [{}, {}])]);
  assert.equal(both.rehab.coverage, "1 of 1 due sessions");
  assert.equal(both.rehabSessions, 1);
  assert.equal(both.health.prescribed, 3);
  assert.equal(both.health.done, 3);
});

test("a partial session keeps what was done and gives way to a finished one", () => {
  const old = planOf("old", block, "Rehab", ["bridge", "clam"], true);
  const next = planOf("next", block, "Rehab", ["squat"]);
  const partial = [
    old,
    next,
    ...logsOf(old, monday, [{ state: "Partial" }, { state: "Skipped" }]),
  ];
  const { rehab, health } = figures(partial);
  assert.deepEqual(sessions(rehab.rows), [
    [monday, "Partial · 0 of 2 exercises"],
  ]);
  // What was skipped in the replaced plan is no longer prescribed.
  assert.deepEqual(health, {
    prescribed: 2,
    done: 0,
    partial: 1,
    skipped: 0,
    unlogged: 1,
  });
  const finished = figures([...partial, ...logsOf(next, monday, [{}])]);
  assert.deepEqual(sessions(finished.rehab.rows), [
    [monday, "Done · 1 of 1 exercises"],
  ]);
  assert.equal(finished.rehab.value, 100);
});

test("a replaced plan with nothing done in it leaves no trace", () => {
  const old = planOf("old", block, "Rehab", ["bridge", "clam"], true);
  const next = planOf("next", block, "Rehab", ["squat"]);
  const states = [{ state: "Pending" }, { state: "Skipped" }] as const;
  const { rehab, rehabSessions, health } = figures([
    old,
    next,
    ...logsOf(old, monday, [...states]),
  ]);
  assert.deepEqual(sessions(rehab.rows), [
    [monday, "Not logged · 0 of 1 exercises"],
  ]);
  assert.equal(rehabSessions, 0);
  assert.equal(health.prescribed, 1);
});

test("work done late keeps the day of its block when the plan is replaced", () => {
  const sunday = shift(monday, -1);
  const planned = session("block", sunday);
  const old = planOf("old", planned, "Rehab", ["bridge"]);
  const logs = logsOf(old, monday, [{}]);
  const before = report([old, ...logs], [planned], {}, wednesday);
  const after = report(
    [
      { ...old, archived: true },
      planOf("next", planned, "Rehab", ["squat"]),
      ...logs,
    ],
    [planned],
    {},
    wednesday,
  );
  assert.deepEqual(after.weeks[6].rehab.rows, before.weeks[6].rehab.rows);
  assert.equal(after.now.rehab.rows.length, 0);
});

test("archived logs count nowhere", () => {
  const gym = planOf("gym", block, "Gym", ["press"]);
  const rehab = planOf("rehab", session("other", monday), "Rehab", ["bridge"]);
  const result = figures([
    gym,
    rehab,
    ...[
      ...logsOf(gym, monday, [{ sets: lifted(60) }]),
      ...logsOf(rehab, monday, [{}]),
    ].map((r) => ({ ...r, archived: true })),
  ]);
  assert.equal(result.strength.value, null);
  // The session was due, and without its logs it is missing.
  assert.equal(result.rehab.value, 0);
  assert.equal(result.gymSessions, null);
  assert.equal(result.rehabSessions, 0);
  assert.equal(result.health.done, 0);
  assert.equal(result.health.unlogged, 1);
  const removed = { ...logsOf(gym, monday, [{}])[0], archived: true };
  assert.equal(stepProgress([gym, removed]).get("block"), "0 of 1 step");
});

test("a plan saved before steps had a category keeps its history", () => {
  const old = planOf("old", block, "Gym", ["press"], true);
  const { category, ...step } = old.body.steps[0];
  const older: Rec<"plan"> = { ...old, body: { ...old.body, steps: [step] } };
  // The exercise itself was archived since.
  const press: Rec<"library"> = {
    kind: "library",
    id: "press",
    parent: null,
    archived: true,
    body: {
      title: "Bench press",
      instructions: "",
      link: "",
      amount: "",
      minutes: null,
      category,
    },
  };
  const records = [
    press,
    older,
    ...logsOf(old, monday, [{ sets: lifted(60) }]),
  ];
  assert.equal(figures(records).strength.value, 60);
});

test("a replacement that goes on with the old plan finishes the session", () => {
  const exercisesOf = ["bridge", "clam"];
  const old = planOf("old", block, "Rehab", exercisesOf, true);
  const next = planOf("next", block, "Rehab", exercisesOf);
  const { rehab, health, rehabSessions } = figures([
    old,
    next,
    ...logsOf(old, monday, [{}, { state: "Partial" }]),
    // The second half a day later. It stays one session, as in one plan.
    ...logsOf(next, shift(monday, 1), [null, {}]),
  ]);
  assert.deepEqual(sessions(rehab.rows), [[monday, "Done · 2 of 2 exercises"]]);
  assert.equal(rehabSessions, 1);
  assert.deepEqual([health.prescribed, health.done], [2, 2]);
});

test("one plan done over two days is one session", () => {
  for (const category of ["Gym", "Rehab"] as const) {
    const plan = planOf("plan", block, category, ["bridge", "clam"]);
    const { gymSessions, rehabSessions } = figures([
      plan,
      ...logsOf(plan, monday, [{}]),
      ...logsOf(plan, shift(monday, 1), [null, {}]),
    ]);
    assert.equal(category === "Gym" ? gymSessions : rehabSessions, 1);
  }
});

test("work done after a block moved stays with the block when replaced", () => {
  // Planned for Sunday, moved to Monday, done on Tuesday and Wednesday.
  const moved = { ...block, date: monday };
  const old = planOf(
    "old",
    session("block", shift(monday, -1)),
    "Rehab",
    ["bridge", "clam"],
    true,
  );
  const logs = [
    ...logsOf(old, wednesday, [{}]),
    ...logsOf(old, shift(monday, 1), [null, {}]),
  ];
  const next = planOf("next", moved, "Rehab", ["bridge", "clam"]);
  const { rehab, health } = figures([old, next, ...logs], [moved]);
  assert.deepEqual(sessions(rehab.rows), [[monday, "Done · 2 of 2 exercises"]]);
  assert.equal(health.prescribed, 2);
  // Moved on once more, the work stays on the first day it was done.
  const later = { ...block, date: wednesday };
  const again = figures(
    [old, planOf("next", later, "Rehab", ["bridge"]), ...logs],
    [later],
  );
  assert.deepEqual(sessions(again.rehab.rows), [
    [shift(monday, 1), "Done · 2 of 2 exercises"],
    [wednesday, "Not logged · 0 of 1 exercises"],
  ]);
});

test("an exercise that a plan holds twice is due twice, and once if replaced", () => {
  const twice = planOf("twice", block, "Rehab", ["bridge", "bridge"]);
  const logs = logsOf(twice, monday, [{ state: "Skipped" }, {}]);
  const { health } = figures([twice, ...logs]);
  assert.deepEqual([health.prescribed, health.done, health.skipped], [2, 1, 1]);
  const once = planOf("once", block, "Rehab", ["bridge"]);
  const replaced = figures([{ ...twice, archived: true }, once, ...logs]);
  assert.deepEqual([replaced.health.prescribed, replaced.health.done], [1, 1]);
  assert.equal(replaced.health.unlogged, 0);
});

test("a plan replaced twice keeps the best of each exercise", () => {
  const first = planOf("first", block, "Rehab", ["bridge"], true);
  const second = planOf("second", block, "Rehab", ["bridge", "clam"], true);
  const third = planOf("third", block, "Rehab", ["bridge", "clam"]);
  const { rehab, health } = figures([
    first,
    second,
    third,
    ...logsOf(first, monday, [{}]),
    ...logsOf(second, monday, [{ state: "Partial" }, {}]),
  ]);
  assert.deepEqual(sessions(rehab.rows), [[monday, "Done · 2 of 2 exercises"]]);
  assert.deepEqual([health.prescribed, health.done], [2, 2]);
});

// What the form of one exercise compares with, on the day it shows.
const lastLoad = (records: Rec[], plan: Rec<"plan">, day: string, step = 0) =>
  lastSession(records, plan, plan.body.steps[step], day)?.body.sets?.[0].load;
// What Health compares its latest session with.
const loadBefore = (records: Rec[]) =>
  exercises(records, "Gym")[0]?.sessions[1]?.[0].body.sets?.[0].load;
const earlier = session("earlier", shift(monday, -7));
const press = (id: string, on: typeof block, load: number, day = on.date) => {
  const plan = planOf(id, on, "Gym", ["press"]);
  return {
    plan,
    records: [plan, ...logsOf(plan, day, [{ sets: lifted(load) }])],
  };
};
const retired = ({ plan, records }: ReturnType<typeof press>) =>
  records.map((r) => (r === plan ? { ...r, archived: true } : r));

test("a replaced plan of the same session is not the last time", () => {
  const before = press("before", earlier, 50);
  const old = press("old", block, 60);
  const now = press("now", block, 65);
  const records = [...before.records, ...retired(old), ...now.records];
  assert.equal(loadBefore(records), 50);
  assert.equal(lastLoad(records, now.plan, monday), 50);
  // The same before the new plan has a log, when the form fills in sets.
  const unlogged = [...before.records, ...retired(old), now.plan];
  assert.equal(lastLoad(unlogged, now.plan, monday), 50);
});

test("a first session has none before it, also after its plan is replaced", () => {
  const old = press("old", block, 60);
  const now = press("now", block, 65);
  const records = [...retired(old), ...now.records];
  assert.equal(loadBefore(records), undefined);
  assert.equal(lastLoad(records, now.plan, monday), undefined);
  assert.equal(
    lastLoad([...retired(old), now.plan], now.plan, monday),
    undefined,
  );
});

test("two blocks on one day are two sessions, each with its own last time", () => {
  const before = press("before", earlier, 50);
  const morning = press("morning", session("morning", monday), 60);
  const evening = press("evening", session("evening", monday), 65);
  const records = [...before.records, ...morning.records, ...evening.records];
  assert.equal(loadBefore(records), 60);
  assert.equal(lastLoad(records, evening.plan, monday), 60);
  // Not the other way round as well.
  assert.equal(lastLoad(records, morning.plan, monday), 50);
});

test("an archived log is never the last time", () => {
  const before = press("before", earlier, 50);
  const other = press("other", session("other", shift(monday, -1)), 60);
  const now = press("now", block, 65);
  const removed = other.records.map((r) =>
    r.kind === "progress" ? { ...r, archived: true } : r,
  );
  const records = [...before.records, ...removed, ...now.records];
  assert.equal(loadBefore(records), 50);
  assert.equal(lastLoad(records, now.plan, monday), 50);
});

test("a corrected date moves a log to the session of that day", () => {
  const before = press("before", earlier, 50);
  const tuesday = shift(monday, 1);
  const old = press("old", block, 60);
  const now = press("now", block, 65, tuesday);
  const records = [...before.records, ...retired(old), ...now.records];
  // Logged on Tuesday, so Monday was another session.
  assert.equal(loadBefore(records), 60);
  assert.equal(lastLoad(records, now.plan, tuesday), 60);
  // While the form holds an earlier date, it answers for that date.
  assert.equal(lastLoad(records, now.plan, monday), 50);
  assert.equal(lastLoad(records, now.plan, shift(earlier.date, -1)), undefined);
  // Without a date there is nothing to compare with.
  assert.equal(lastLoad(records, now.plan, ""), undefined);
});

test("the last session answers with its latest log", () => {
  const first = press("first", earlier, 45);
  const second = press("second", earlier, 50);
  const morning = press("morning", session("morning", monday), 60);
  const evening = press("evening", session("evening", monday), 65);
  const past = [...retired(first), ...second.records];
  const older = press("older", session("older", shift(monday, -14)), 40);
  assert.equal(
    lastLoad([...older.records, ...past, morning.plan], morning.plan, monday),
    50,
  );
  // The evening has no log yet and comes after the morning.
  const records = [...past, ...morning.records, evening.plan];
  assert.equal(lastLoad(records, evening.plan, monday), 60);
});

test("an exercise with a new category still has its last time", () => {
  const before = planOf("before", earlier, "Rehab", ["press"]);
  const now = planOf("now", block, "Gym", ["press"]);
  const records = [
    before,
    ...logsOf(before, earlier.date, [{ sets: lifted(50) }]),
    now,
  ];
  assert.equal(lastLoad(records, now, monday), 50);
});
