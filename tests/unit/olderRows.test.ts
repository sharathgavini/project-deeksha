// What the screens work out from the answers of the server has to be what they
// work out from the records themselves.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { ExerciseLog } from "../../src/contracts/history.ts";
import type { Rec } from "../../src/contracts/records.ts";
import { entryList } from "../../web/features/agenda/entryList.ts";
import {
  history,
  lastOf,
  lastSession,
  sessionPage,
} from "../../web/features/health/sessions.ts";
import { recent } from "../../web/features/nutrition/intake.ts";
import { report } from "../../web/features/progress/progressMetrics.ts";
import { lifted, logsOf, planOf, session } from "../fixtures/replaced.ts";
import { block } from "../fixtures/plan.ts";

const [monday, wednesday] = ["2026-03-16", "2026-03-18"];
const [first, second] = [
  session("first", monday),
  session("second", wednesday),
];
const plans = [
  planOf("a", first, "Gym", ["press", "row"]),
  // Replaced on the same day, so both are one session.
  planOf("b", second, "Gym", ["press"], true),
  planOf("c", second, "Rehab", ["press", "press"]),
];
const records: Rec[] = [
  ...plans,
  ...logsOf(plans[2], wednesday, [{ sets: lifted(65) }]),
  ...logsOf(plans[0], monday, [{ sets: lifted(50) }, { sets: lifted(40) }]),
  ...logsOf(plans[1], wednesday, [{ sets: lifted(60) }]),
  ...logsOf(plans[2], monday, [null, { state: "Partial" }]),
];
// As the server gives them: one exercise, with the place of each log.
const answerOf = (item: string): ExerciseLog[] =>
  history(records)
    .filter((r) => r.step.item === item)
    .map(({ log, entry, step, category }) => ({
      log,
      entry,
      title: step.title,
      category,
      seq: records.indexOf(log),
    }));

test("the last time is the same from the logs of one exercise", () => {
  const logs = answerOf("press");
  assert.equal(logs.length, 4);
  for (const plan of plans)
    for (const step of plan.body.steps)
      for (const day of ["2026-03-10", monday, "2026-03-17", wednesday])
        assert.equal(
          lastOf(answerOf(step.item), plan, step, day)?.id,
          lastSession(records, plan, step, day)?.id,
          [plan.id, step.key, day].join(),
        );
});

test("pages of an exercise compare each session with the one before it", () => {
  const logs = answerOf("press");
  const row = ({ log, before }: ReturnType<typeof sessionPage>["rows"][0]) => [
    log.id,
    before?.[0]?.load ?? null,
  ];
  const all = sessionPage(logs, false).rows.map(row);
  // The answer stops after Monday, or already after Wednesday.
  const cut = sessionPage(logs, true);
  assert.deepEqual(cut.rows.map(row), all.slice(0, 2));
  assert.equal(cut.next, "2026-03-17");
  const wednesdays = logs.filter((l) => l.log.body.day === wednesday);
  const one = sessionPage(wednesdays, true);
  assert.equal(one.rows.length, 2);
  assert.equal(one.next, wednesday);
  assert.deepEqual(sessionPage([], false), { rows: [], next: "" });
});

test("lifts that were done long ago can be chosen in Progress", () => {
  const known = report(records, [], {}, wednesday);
  assert.deepEqual(known.lifts, [
    { item: "press", title: "press" },
    { item: "row", title: "row" },
  ]);
  const lifts = [...known.lifts, { item: "squat", title: "Squat" }];
  const given = report(records, [], {}, wednesday, undefined, lifts);
  assert.deepEqual(given.weeks, known.weeks);
  const old = report(records, [], {}, wednesday, "squat", lifts);
  assert.equal(old.lift?.title, "Squat");
  assert.equal(old.now.strength.value, null);
});

test("something taken long ago can be logged again, unless it was archived", () => {
  const drink = (id: string, day: string, archived = false): Rec<"drink"> => ({
    kind: "drink",
    id,
    parent: null,
    archived,
    body: {
      day,
      time: "",
      title: id,
      ml: 200,
      sodium: null,
      potassium: null,
      magnesium: null,
      note: "",
    },
  });
  const earlier = [
    drink("tea", "2025-03-02"),
    drink("juice", "2025-03-02"),
    drink("milk", "2025-03-01"),
  ];
  const ids = (here: Rec[]) =>
    recent(here, "drink", 3, earlier).map((r) => r.id);
  assert.deepEqual(ids([]), ["tea", "juice", "milk"]);
  assert.deepEqual(
    ids([drink("water", monday), drink("tea", "2025-03-02", true)]),
    ["water", "juice", "milk"],
  );
});

test("a part of Planner lists its days, and the first part what is still open", () => {
  const items = [
    block("then", "Then", "2025-03-01", "09:00"),
    block("open", "Open", "2025-01-01", "09:00"),
    block("now", "Now", monday, "09:00"),
  ];
  const list = (options: Partial<Parameters<typeof entryList>[2]>) =>
    entryList(items, [], {
      view: "Planner",
      date: monday,
      search: "",
      ...options,
    }).visible.map((i) => i.id);
  assert.deepEqual(list({}), ["open", "then", "now"]);
  assert.deepEqual(list({ shows: (i) => i.id !== "then" }), ["open", "now"]);
  const range = { from: "2025-02-01", to: "2025-03-28" };
  assert.deepEqual(list({ range }), ["then"]);
});
