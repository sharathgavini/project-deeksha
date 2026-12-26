import { test } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { schema, write } from "../src/planner.ts";
import {
  trackSchema,
  missingRefs,
  readRecords,
  writeRecords,
} from "../src/track.ts";
import { mediaSchema } from "../src/media.ts";
import { refsOf, validChanges, type Rec } from "../src/trackTypes.ts";
import { planFrom } from "../web/track.ts";
import { attachments, copyWeek, empty } from "../web/week.ts";
import {
  adherence,
  changeText,
  exercises,
  ftpOn,
  goalProgress,
  hours,
  intensity,
  lastSession,
  plannedSets,
  rideProgress,
  rideText,
  sessionText,
  setsText,
  sleepAverage,
  trend,
} from "../web/training.ts";
import { sampleGym, sampleRehab, sampleTraining } from "../scripts/sample.ts";
import type { Item } from "../web/plan.ts";

// A Saturday. The week runs 21 to 27 December.
const today = "2026-12-26";
const make = <K extends Rec["kind"]>(
  kind: K,
  id: string,
  body: Rec<K>["body"],
  parent: string | null = null,
) => ({ kind, id, parent, archived: false, body }) as Rec<K>;
const ride = (id: string, day: string, patch = {}) =>
  make("ride", id, {
    day,
    time: "",
    km: null,
    minutes: null,
    power: null,
    entry: "",
    note: "",
    ...patch,
  });
const sleep = (day: string, minutes: number, patch = {}) =>
  make("sleep", "sleep-" + day, {
    day,
    minutes,
    bed: "",
    wake: "",
    quality: null,
    note: "",
    ...patch,
  });
const set = (reps: number | null, load: number | null = null, patch = {}) => ({
  reps,
  load,
  unit: "kg" as const,
  seconds: null,
  ...patch,
});
const item = (id: string, date: string, patch: Partial<Item> = {}): Item => ({
  id,
  title: "Gym",
  area: "Health",
  date,
  time: "09:00",
  status: "Pending",
  note: "",
  kind: "block",
  timing: { minutes: 90 },
  ...patch,
});
const planned = (source: Rec[], block: Item, id: string) => ({
  ...planFrom(source.at(-1) as Rec<"routine">, source, block),
  id,
});
const logged = (plan: Rec<"plan">, title: string, day: string, patch = {}) => {
  const step = plan.body.steps.find((s) => s.title === title)!;
  return make(
    "progress",
    plan.id + "-" + step.key,
    { step: step.key, state: "Done", actual: "", note: "", day, ...patch },
    plan.id,
  );
};

test("training records keep units and never turn a blank into zero", () => {
  const good: Rec[] = [
    ride("r1", today, { km: 0 }),
    ride("r2", today, { km: 24.25, minutes: 62, power: 148, time: "05:30" }),
    ride("r3", today, { power: 0 }),
    make("rideTarget", "t1", {
      entry: "ride",
      day: today,
      km: 25,
      minutes: null,
      power: null,
      note: "Easy",
    }),
    make("ftp", "f1", { day: today, watts: 210, note: "" }),
    make("goal", "g1", {
      metric: "Ride distance",
      value: 120,
      from: today,
      due: "",
      note: "",
    }),
    sleep(today, 440, { bed: "22:40", wake: "06:10", quality: 4 }),
    make("symptom", "s1", {
      day: today,
      time: "",
      area: "Left knee",
      type: "Stiffness",
      severity: null,
      when: "Next day",
      entry: "",
      note: "",
    }),
  ];
  for (const r of good) assert(validChanges([r]), r.id);
  const patch = (r: Rec, body: object) => [
    { ...r, body: { ...r.body, ...body } },
  ];
  const bad: [Rec, object][] = [
    // Nothing measured, negative, not a number, or an impossible day or time.
    [good[0], { km: null }],
    [good[0], { km: -1 }],
    [good[0], { km: "24" }],
    [good[0], { km: NaN }],
    [good[1], { minutes: 0 }],
    [good[1], { power: 90.5 }],
    [good[1], { time: "25:00" }],
    [good[1], { day: "2026-02-30" }],
    [good[1], { extra: 1 }],
    [good[3], { km: null }],
    [good[3], { entry: "" }],
    [good[4], { watts: 0 }],
    [good[5], { metric: "Weight" }],
    [good[5], { value: 0 }],
    [good[6], { minutes: null }],
    [good[6], { minutes: 1441 }],
    [good[6], { quality: 6 }],
    [good[7], { severity: 11 }],
    [good[7], { area: " " }],
    [good[7], { when: "Often" }],
  ];
  for (const [r, body] of bad)
    assert(!validChanges(patch(r, body)), r.id + JSON.stringify(body));
  // One record per night, so a correction never makes a second one.
  assert(!validChanges([{ ...good[6], id: "another" }]));
  // Links to a block are checked. A blank one is not a link.
  assert.deepEqual(refsOf([good[0], good[3], good[7]]), [
    { kind: "entry", id: "ride" },
  ]);
  assert.equal(rideText(good[0].body as any), "0 km");
  assert.equal(rideText(good[1].body as any), "24.25 km · 1 h 2 min · 148 W");
  assert.equal(hours(440), "7 h 20 min");
  assert.equal(hours(45), "45 min");
  assert.equal(hours(420), "7 h");
});

test("sets hold reps, load and holds, with discomfort beside them", () => {
  const plan = planned(sampleGym, item("a", today), "plan");
  const log = (patch: object) => logged(plan, "Bench press", today, patch);
  for (const sets of [
    [set(8, 60), set(6, 60)],
    [set(0, 60)],
    [set(null, null, { seconds: 30 })],
    [set(8, 0)],
    [set(8, 132.5, { unit: "lb" })],
  ])
    assert(validChanges([log({ sets, discomfort: 0 })]));
  assert(validChanges([log({})]), "Older logs have neither");
  for (const patch of [
    { sets: [set(null)] },
    { sets: [set(-1, 60)] },
    { sets: [set(7.5, 60)] },
    { sets: [set(8, 60, { unit: "stone" })] },
    { sets: Array(31).fill(set(8, 60)) },
    { discomfort: 11 },
    { discomfort: "2" },
  ])
    assert(!validChanges([log(patch)]), JSON.stringify(patch));
  assert.equal(
    setsText([set(8, 60), set(8, 60), set(6, 62.5)]),
    "2 × 8 reps at 60 kg, 6 reps at 62.5 kg",
  );
  assert.equal(setsText([set(12), set(12)]), "2 × 12 reps");
  assert.equal(setsText([set(null, null, { seconds: 30 })]), "30 s");
  assert.equal(setsText([set(null, 20)]), "20 kg");
  assert.equal(setsText([set(1, 0)]), "1 rep at 0 kg");
  // The planned amount only sizes the form. It is never taken as done.
  assert.deepEqual(plannedSets("3 × 8"), { sets: 3, reps: 8, seconds: null });
  assert.deepEqual(plannedSets("2x10 each side"), {
    sets: 2,
    reps: 10,
    seconds: null,
  });
  assert.deepEqual(plannedSets("3 × 20 s"), {
    sets: 3,
    reps: null,
    seconds: 20,
  });
  for (const amount of ["4 × 20 m", "5 min", "", "99 × 8", "3 × 2 min"])
    assert.equal(plannedSets(amount), null, amount);
});

test("a dated plan keeps the category and equipment it was made with", () => {
  const source = sampleGym.map((r) =>
    r.id === "gym-bench"
      ? { ...r, body: { ...r.body, equipment: "Barbell" } }
      : r,
  ) as Rec[];
  assert(validChanges(source));
  const plan = planned(source, item("a", today), "plan");
  const step = plan.body.steps.find((s) => s.title === "Bench press")!;
  assert.equal(step.category, "Gym");
  assert.equal(step.equipment, "Barbell");
  assert(validChanges([plan]));
  // A plan saved before this slice reads its category from the library.
  const { category, equipment, ...older } = step;
  const old = { ...plan, body: { ...plan.body, steps: [older] } };
  assert(validChanges([old]));
  const log = logged(plan, "Bench press", today, { sets: [set(8, 60)] });
  const records = [...source, old, { ...log, id: "plan-" + older.key }];
  assert.equal(exercises(records, "Gym").length, 1);
});

test("a session compares with the last one of the same exercise", () => {
  const plans = ["2026-12-14", "2026-12-21", today].map((day, i) =>
    planned(sampleGym, item("b" + i, day), "p" + i),
  );
  const title = "Bench press";
  const step = plans[2].body.steps.find((s) => s.title === title)!;
  const logs = [
    logged(plans[0], title, "2026-12-14", { sets: [set(8, 55), set(8, 55)] }),
    logged(plans[1], title, "2026-12-21", { sets: [set(8, 60), set(6, 60)] }),
  ];
  const records: Rec[] = [...sampleGym, ...plans, ...logs];
  const last = lastSession(records, plans[2], step, today)!;
  assert.equal(last.body.day, "2026-12-21");
  // A session never compares with itself or a later one.
  const first = plans[0].body.steps.find((s) => s.title === title)!;
  assert.equal(lastSession(records, plans[0], first, "2026-12-14"), undefined);
  // Renaming the exercise keeps its history. Skipped or reset steps have none.
  const renamed = records.map((r) =>
    r.id === "gym-bench"
      ? ({ ...r, body: { ...r.body, title: "Flat bench" } } as Rec)
      : r,
  );
  const next = planned(
    renamed.filter((r) => r.kind === "library" || r.kind === "routine"),
    item("c", today),
    "p3",
  );
  const again = next.body.steps.find((s) => s.title === "Flat bench")!;
  assert.equal(
    lastSession([...renamed, next], next, again, today)?.id,
    last.id,
  );
  for (const state of ["Skipped", "Pending"] as const)
    assert.equal(
      lastSession(
        records.map((r) =>
          r.id === last.id ? ({ ...r, body: { ...r.body, state } } as Rec) : r,
        ),
        plans[2],
        step,
        today,
      )?.body.day,
      "2026-12-14",
    );
  // A replaced plan keeps its log in the history.
  const replaced = records.map((r) =>
    r.id === "p1" ? { ...r, archived: true } : r,
  );
  assert.equal(
    lastSession(replaced, plans[2], step, today)?.body.day,
    "2026-12-21",
  );
  const before = [set(8, 60), set(6, 60)];
  assert.equal(
    changeText([set(8, 62.5), set(8, 62.5)], before),
    "+2.5 kg top load, +2 reps",
  );
  assert.equal(changeText(before, before), "Same top load, same reps");
  assert.equal(
    changeText([set(8, 55), set(5, 55)], before),
    "−5 kg top load, −1 rep",
  );
  // Units convert. What is unknown on either side is left out.
  assert.equal(
    changeText(
      [set(8, 132.277, { unit: "lb" }), set(6, 100, { unit: "lb" })],
      [...before],
    ),
    "Same top load, same reps",
  );
  assert.equal(changeText([set(null, 65)], before), "+5 kg top load");
  assert.equal(changeText([set(8), set(8)], before), "+2 reps");
  assert.equal(changeText([set(null, null, { seconds: 30 })], before), "");
  assert.equal(
    changeText(
      [set(null, null, { seconds: 30 })],
      [set(null, null, { seconds: 20 })],
    ),
    "+10 s hold",
  );
  // The list for the Health screen has the latest first.
  const [bench] = exercises(records, "Gym");
  assert.deepEqual(
    bench.sessions.map((s) => s.body.day),
    ["2026-12-21", "2026-12-14"],
  );
  assert.equal(bench.title, title);
  assert.deepEqual(exercises(records, "Rehab"), []);
});

test("rehab adherence counts what was prescribed on each day", () => {
  const blocks = ["2026-12-20", "2026-12-21", "2026-12-22", "2026-12-28"].map(
    (day, i) => item("r" + i, day, { title: "Rehab" }),
  );
  const plans = blocks.map((b, i) => planned(sampleRehab, b, "h" + i));
  const all = plans[0].body.steps.filter((s) => s.category === "Rehab").length;
  const records: Rec[] = [
    ...sampleRehab,
    ...plans,
    logged(plans[1], "Glute bridge", "2026-12-21"),
    logged(plans[1], "Clamshell", "2026-12-21", { state: "Partial" }),
    logged(plans[1], "Bird dog", "2026-12-21", { state: "Skipped" }),
    // Not an exercise, so not part of the prescription.
    logged(plans[1], "Note how it felt", "2026-12-21"),
  ];
  const week = (items = blocks, from = "2026-12-20") =>
    adherence(records, items, from, today);
  assert.deepEqual(week(blocks, "2026-12-21"), {
    prescribed: 2 * all,
    done: 1,
    partial: 1,
    skipped: 1,
    unlogged: 2 * all - 3,
  });
  assert.equal(week().prescribed, 3 * all);
  // A block moved to another day counts there, and a future one not yet.
  const moved = blocks.map((b) =>
    b.id === "r0" ? { ...b, date: "2026-12-27" } : b,
  );
  assert.equal(week(moved).prescribed, 2 * all);
  // A replaced plan is no longer prescribed.
  const replaced = records.map((r) =>
    r.id === "h2" ? { ...r, archived: true } : r,
  );
  assert.equal(
    adherence(replaced, blocks, "2026-12-20", today).prescribed,
    2 * all,
  );
});

test("trends and goals tell missing from zero", () => {
  const rides = [
    ride("r1", "2026-12-20", { km: 40 }),
    ride("r2", "2026-12-22", { km: 24.2, minutes: 60 }),
    ride("r3", "2026-12-22", { km: 10.1 }),
    ride("r4", "2026-12-23", { minutes: 45 }),
    ride("r5", "2026-12-24", { km: 0 }),
    { ...ride("r6", "2026-12-25", { km: 99 }), archived: true },
  ];
  const days = trend(rides, today);
  assert.deepEqual(
    days.map((d) => d.km),
    [40, null, 34.3, null, 0, null, null],
  );
  assert.deepEqual(
    days.map((d) => d.rides),
    [1, 0, 2, 1, 1, 0, 0],
  );
  const goal = (metric: any, value: number) =>
    make("goal", "g", { metric, value, from: "2026-12-01", due: "", note: "" });
  const at = (metric: string, value: number, records: Rec[] = rides) =>
    goalProgress(goal(metric, value), records, today);
  assert.deepEqual(at("Ride distance", 120), {
    actual: 34.3,
    missing: 1,
    reached: false,
  });
  assert.deepEqual(at("Ride time", 60), {
    actual: 105,
    missing: 2,
    reached: true,
  });
  assert.deepEqual(at("Rides", 4), { actual: 4, missing: 0, reached: true });
  // Nothing recorded is not zero.
  assert.deepEqual(at("Ride distance", 120, []), {
    actual: null,
    missing: 0,
    reached: false,
  });
  assert.equal(at("Ride distance", 120, [rides[4]]).actual, 0);
  assert.equal(at("Ride distance", 120, [rides[3]]).actual, null);
  const nights = [
    sleep("2026-12-19", 300),
    sleep("2026-12-22", 420),
    sleep("2026-12-24", 450),
  ];
  assert.deepEqual(sleepAverage(nights, today), { minutes: 435, nights: 2 });
  assert.deepEqual(sleepAverage([], today), { minutes: null, nights: 0 });
  assert.equal(at("Sleep", 420, nights).actual, 435);
  const ftp = [
    make("ftp", "f1", { day: "2026-12-01", watts: 200, note: "" }),
    make("ftp", "f2", { day: "2026-12-24", watts: 210, note: "" }),
  ];
  assert.equal(ftpOn(ftp, "2026-12-23"), 200);
  assert.equal(ftpOn(ftp, "2026-12-24"), 210);
  assert.equal(ftpOn(ftp, "2026-11-30"), null);
  assert.equal(at("FTP", 220, ftp).actual, 210);
  // Power is compared with the FTP of that day, not the latest one.
  const hard = ride("p", "2026-12-23", { power: 150 }).body;
  assert.equal(intensity(ftp, hard), 75);
  assert.equal(intensity([], hard), null);
  assert.equal(intensity(ftp, { ...hard, power: null }), null);
  const plan = planned(sampleGym, item("a", "2026-12-22"), "plan");
  const gym = [
    ...sampleGym,
    plan,
    logged(plan, "Bench press", "2026-12-22"),
    logged(plan, "Seated row", "2026-12-22"),
    logged(plan, "Set up the rack", "2026-12-21"),
  ];
  assert.equal(at("Gym sessions", 3, gym).actual, 1);
  assert.equal(at("Rehab sessions", 3, gym).actual, null);
});

test("a ride target stays apart from the ride and follows a copied week", () => {
  const from = "2026-12-21",
    to = "2026-12-28";
  const block = item("2026-12-21-0", from, {
    title: "Cycling",
    kind: "routine",
  });
  const target = make("rideTarget", "t1", {
    entry: block.id,
    day: from,
    km: 25,
    minutes: 60,
    power: null,
    note: "Easy",
  });
  const actual = ride("r1", from, { km: 22, entry: block.id });
  const records: Rec[] = [target, actual];
  assert.equal(rideProgress([target]).get(block.id), "Target 25 km · 1 h");
  assert.equal(rideProgress(records).get(block.id), "Rode 22 km");
  const data = { items: [block], modes: {} };
  const draft = copyWeek(data, records, empty, from, to, today);
  const made = attachments(data, records, draft);
  assert.deepEqual(
    made.map((r) => [r.kind, (r.body as any).entry, (r.body as any).day]),
    [["rideTarget", "2026-12-28-0", to]],
  );
  assert.notEqual(made[0].id, target.id);
  assert.equal((made[0].body as any).km, 25);
  // Repeating adds nothing, and a removed target is not copied.
  const saved = { items: [block, ...draft.added], modes: {} };
  assert.deepEqual(attachments(saved, [...records, ...made], draft), []);
  assert.deepEqual(
    attachments(data, [{ ...target, archived: true }, actual], draft),
    [],
  );
});

test("training records persist by owner and reject links to other accounts", async () => {
  const db = new PGlite();
  try {
    await db.exec(
      "CREATE TABLE users(id serial primary key,name text,rev int default 0,data jsonb);CREATE TABLE sessions(owner int,token text,expires timestamptz);INSERT INTO users(name) VALUES('a'),('b')",
    );
    for (let i = 0; i < 2; i++)
      for (const sql of [...schema, ...trackSchema, ...mediaSchema])
        await db.query(sql);
    const block = item("ride", today, { title: "Cycling" });
    await db.query(write, [
      JSON.stringify({ items: [block], modes: {} }),
      1,
      0,
    ]);
    const save = async (owner: number, rev: number, changes: Rec[]) =>
      (await db.query<any>(writeRecords, [JSON.stringify(changes), owner, rev]))
        .rows.length;
    const all = async (owner: number) =>
      (await db.query<any>(readRecords, [owner])).rows[0].records as Rec[];
    const target = make("rideTarget", "t1", {
      entry: "ride",
      day: today,
      km: 25,
      minutes: null,
      power: null,
      note: "",
    });
    const mine = [target, ride("r1", today, { km: 0, entry: "ride" })];
    assert.equal(await save(1, 1, mine), 1);
    assert.deepEqual(await all(1), mine);
    assert.deepEqual(await all(2), []);
    const missing = async (owner: number) =>
      (await db.query(missingRefs, [JSON.stringify(refsOf(mine)), owner])).rows
        .length;
    assert.equal(await missing(1), 0);
    assert.equal(await missing(2), 1);
    // One target per block. Replacing it archives the old one.
    await assert.rejects(save(1, 2, [{ ...target, id: "t2" }]));
    assert.equal(
      await save(1, 2, [
        { ...target, archived: true },
        { ...target, id: "t2" },
      ]),
      1,
    );
    // The same night twice is one record with the correction.
    assert.equal(await save(1, 3, [sleep(today, 400)]), 1);
    assert.equal(await save(1, 4, [sleep(today, 430)]), 1);
    const nights = (await all(1)).filter((r) => r.kind === "sleep");
    assert.deepEqual(
      nights.map((r) => (r.body as any).minutes),
      [430],
    );
  } finally {
    await db.close();
  }
});

test("the synthetic training history is valid and has gaps", () => {
  const records = sampleTraining(today);
  assert(validChanges(records));
  assert(trend(records, today).some((d) => d.km === null));
  assert(trend(records, today).some((d) => d.km === 0));
  assert(sleepAverage(records, today).nights < 7);
});

test("a goal only counts from its start date", () => {
  const rides = [
    ride("r1", "2026-12-21", { km: 30, minutes: 60 }),
    ride("r2", "2026-12-23", { km: 20 }),
    ride("r3", today, { km: 5, minutes: 20 }),
  ];
  const plan = planned(sampleGym, item("a", "2026-12-21"), "p");
  const records: Rec[] = [
    ...sampleGym,
    plan,
    logged(plan, "Bench press", "2026-12-21"),
    ...rides,
    sleep("2026-12-22", 300),
    sleep("2026-12-24", 420),
    make("ftp", "f1", { day: "2026-12-01", watts: 210, note: "" }),
  ];
  const at = (metric: any, from: string, on = today) =>
    goalProgress(
      make("goal", "g", { metric, value: 1, from, due: "", note: "" }),
      records,
      on,
    );
  // Not started, so nothing counts and nothing is reached, whatever the metric.
  for (const metric of [
    "Ride distance",
    "Ride time",
    "Rides",
    "Gym sessions",
    "Rehab sessions",
    "Sleep",
    "FTP",
  ])
    assert.deepEqual(
      at(metric, "2027-01-02"),
      { actual: null, missing: 0, reached: false },
      metric,
    );
  // Started midweek. The start day itself counts and earlier days do not.
  assert.deepEqual(at("Ride distance", "2026-12-23"), {
    actual: 25,
    missing: 0,
    reached: true,
  });
  assert.equal(at("Ride time", "2026-12-23").missing, 1);
  assert.equal(at("Rides", today).actual, 1);
  assert.equal(at("Gym sessions", "2026-12-21").actual, 1);
  assert.equal(at("Gym sessions", "2026-12-22").actual, null);
  assert.equal(at("Sleep", "2026-12-23").actual, 420);
  // Started in an earlier week. The week still begins on Monday.
  assert.equal(at("Ride distance", "2026-12-01").actual, 55);
  // FTP is the level in force, so an earlier test holds once the goal starts.
  assert.equal(at("FTP", today).actual, 210);
});

test("a partly done session says so with and without sets", () => {
  const body = (state: "Done" | "Partial", patch = {}) => ({
    ...logged(
      planned(sampleGym, item("a", today), "p"),
      "Bench press",
      today,
      patch,
    ).body,
    state,
  });
  const sets = [set(8, 60)];
  assert.equal(sessionText(body("Done")), "Done, no sets recorded");
  assert.equal(sessionText(body("Partial")), "Partly done, no sets recorded");
  assert.equal(sessionText(body("Done", { sets })), "8 reps at 60 kg");
  assert.equal(
    sessionText(body("Partial", { sets, discomfort: 2 })),
    "Partly done · 8 reps at 60 kg · Discomfort 2 of 10",
  );
  assert.equal(
    sessionText(body("Partial", { actual: "One round" })),
    "Partly done · One round",
  );
});
