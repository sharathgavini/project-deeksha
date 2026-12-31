import assert from "node:assert/strict";
import { test } from "node:test";
import { validMutation, type Item } from "../../../src/contracts/plan.ts";
import { measures } from "../../../src/contracts/progress.ts";
import {
  validChanges,
  type Bodies,
  type Kind,
  type Rec,
} from "../../../src/contracts/records.ts";
import {
  compareWeeks,
  format,
  report,
} from "../../../web/features/progress/progressMetrics.ts";
import { shift } from "../../../web/shared/dates.ts";

// A Wednesday, so its week has three days so far and the one before is compared
// over the same three.
const wednesday = "2026-12-23";
const monday = shift(wednesday, -2);
const lastMonday = shift(monday, -7);

const record = <K extends Kind>(
  kind: K,
  id: string,
  body: Bodies[K],
  parent: string | null = null,
) => ({ kind, id, parent, archived: false, body }) as Rec<K>;
const reportOf = (records: Rec[], items: Item[] = []) => {
  // Real saves accept these, except that an empty one is refused.
  if (records.length) assert(validChanges(records));
  if (items.length)
    assert(validMutation({ rev: 0, data: { items, modes: {} } }));
  return report(records, items, {}, wednesday);
};
const ride = (id: string, day: string, km: number | null) =>
  record("ride", id, {
    day,
    time: "",
    km,
    minutes: km === null ? 30 : null,
    power: null,
    entry: "",
    note: "",
  });

test("cycling adds distance over matching weekdays and counts missing ones", () => {
  const rides = [
    ride("mon", monday, 20.25),
    ride("wed", wednesday, 10),
    ride("last-mon", lastMonday, 25),
    // Later in last week than today is in this one.
    ride("last-thu", shift(lastMonday, 3), 40),
  ];
  const { now, previous, weeks } = reportOf(rides);
  assert.deepEqual(
    [now.cycling.value, now.cycling.missing, now.cycling.coverage],
    [30.3, 0, "2 rides"],
  );
  assert.equal(previous.cycling.value, 25);
  assert.equal(weeks[6].cycling.value, 65);
  const partial = reportOf([...rides, ride("tue", shift(monday, 1), null)]);
  assert.equal(partial.now.cycling.value, 30.3);
  assert.equal(partial.now.cycling.coverage, "2 rides · 1 missing");
  assert.equal(compareWeeks(partial, "cycling"), "Not enough data");
});

test("sleep is an average per night, and a night without a record is not a zero", () => {
  const night = (day: string, minutes: number) =>
    record("sleep", "sleep-" + day, {
      day,
      minutes,
      bed: "",
      wake: "",
      quality: null,
      note: "",
    });
  const { now, previous } = reportOf([
    night(monday, 400),
    night(wednesday, 451),
  ]);
  assert.deepEqual([now.sleep.value, now.sleep.coverage], [426, "2 nights"]);
  assert.equal(previous.sleep.value, null);
});

test("learning counts recalls that passed and leaves practice attempts out", () => {
  const topic = record("topic", "queues", {
    subject: "System design",
    title: "Queues",
    cue: "",
    learned: lastMonday,
    minutes: 20,
    confidence: null,
    notebook: "",
    link: "",
    mistakes: "",
  });
  const log = (id: string, passed: boolean, type: "Recall" | "Attempt") =>
    record(
      "log",
      id,
      {
        type,
        day: monday,
        passed,
        independent: true,
        direction: "",
        minutes: 5,
        note: "",
      },
      topic.id,
    );
  const { now } = reportOf([
    topic,
    log("1", true, "Recall"),
    log("2", true, "Recall"),
    log("3", false, "Recall"),
    log("4", false, "Attempt"),
  ]);
  assert.deepEqual(
    [now.learning.value, now.learning.coverage],
    [67, "2 of 3 recalls"],
  );
});

test("career counts an application once, in the week it first reached interviews", () => {
  const job = record("posting", "job", {
    role: "Engineer",
    company: "Acme",
    city: "",
    work: "",
    pay: "",
    source: "",
    provider: "",
    externalId: "",
    url: "",
    canonical: "",
    description: "",
    gaps: "",
    notes: "",
  });
  const application = record(
    "application",
    "app",
    {
      channel: "Direct",
      cv: "",
      referral: "",
      contact: "",
      step: "",
      followUp: "",
      offer: null,
    },
    job.id,
  );
  const stage = (
    id: string,
    day: string,
    stage: Bodies["stage"]["stage"] = "Interviewing",
  ) => record("stage", id, { stage, day, note: "" }, application.id);
  const { now, previous } = reportOf([
    job,
    application,
    stage("applied", shift(lastMonday, -7), "Applied"),
    stage("again", monday),
    stage("first", lastMonday),
  ]);
  assert.equal(previous.career.value, 1);
  assert.equal(now.career.value, null);
});

const set = (reps: number, load: number | null, unit: "kg" | "lb") => ({
  reps,
  load,
  unit,
  seconds: null,
});
// A routine copied to a day, with what was logged for each of its steps.
const session = (
  day: string,
  category: "Gym" | "Rehab",
  logged: (Partial<Bodies["progress"]> | null)[],
): Rec[] => {
  const id = category + "-" + day;
  const steps = logged.map((_, i) => ({
    key: String(i + 1),
    item: "exercise-" + (i + 1),
    title: "Exercise " + (i + 1),
    instructions: "",
    link: "",
    amount: "",
    minutes: null,
    category,
  }));
  return [
    record(
      "plan",
      id,
      { entry: "block-" + id, day, title: category, objective: "", steps },
      "routine",
    ),
    ...logged.flatMap((body, i) =>
      body
        ? [
            record(
              "progress",
              id + "-" + (i + 1),
              {
                step: String(i + 1),
                state: "Done",
                actual: "",
                note: "",
                day,
                ...body,
              },
              id,
            ),
          ]
        : [],
    ),
  ];
};

test("strength follows the top load of one exercise, with pounds as kilograms", () => {
  const records = [
    ...session(monday, "Gym", [
      {
        sets: [set(8, 50, "kg"), set(5, 132.3, "lb")],
      },
      { sets: [set(10, 20, "kg")] },
    ]),
    ...session(lastMonday, "Gym", [{ sets: [set(8, 55, "kg")] }]),
  ];
  const all = reportOf(records);
  assert.equal(all.lift?.item, "exercise-1");
  assert.deepEqual(
    all.lifts.map((l) => l.item),
    ["exercise-1", "exercise-2"],
  );
  assert.equal(all.now.strength.value, 60);
  assert.equal(all.previous.strength.value, 55);
  const other = report(records, [], {}, wednesday, "exercise-2");
  assert.equal(other.now.strength.value, 20);
  assert.equal(other.previous.strength.value, null);
  // A set without a load leaves that session unknown.
  const unknown = reportOf([
    ...records,
    ...session(wednesday, "Gym", [{ sets: [set(8, null, "kg")] }]),
  ]);
  assert.equal(unknown.now.strength.value, 60);
  assert.equal(unknown.now.strength.missing, 1);
});

test("strength takes the best session of a week and ignores an unknown choice", () => {
  const at = (day: string, load: number) =>
    session(day, "Gym", [{ sets: [set(5, load, "kg")] }]);
  const records = [...at(monday, 60), ...at(wednesday, 50)];
  assert.equal(reportOf(records).now.strength.value, 60);
  const unknown = report(records, [], {}, wednesday, "never-logged");
  assert.equal(unknown.lift, undefined);
  assert.equal(unknown.now.strength.value, null);
});

test("rehab follows a moved block, skipped steps and older plans", () => {
  const [plan] = session(monday, "Rehab", [{}]) as Rec<"plan">[];
  const block: Item = {
    id: plan.body.entry,
    title: "Rehab",
    area: "Health",
    date: wednesday,
    time: "18:00",
    status: "Pending",
    note: "",
    kind: "block",
    timing: { minutes: 20 },
  };
  const days = (records: Rec[], items: Item[] = []) =>
    reportOf(records, items).now.rehab.rows.map((r) => [r.day, r.v, r.text]);
  assert.deepEqual(days([plan], [block]), [
    [wednesday, null, "Not logged · 0 of 1 exercises"],
  ]);
  assert.deepEqual(
    days([
      ...session(monday, "Rehab", [{ state: "Skipped" }]),
      ...session(wednesday, "Rehab", [{ state: "Pending" }]),
    ]),
    [
      [monday, 0, "Skipped · 0 of 1 exercises"],
      [wednesday, null, "Not logged · 0 of 1 exercises"],
    ],
  );
  // Plans saved before steps had a category look it up in the library.
  const older = {
    ...plan,
    body: {
      ...plan.body,
      steps: plan.body.steps.map(({ category, ...step }) => step),
    },
  };
  assert.deepEqual(days([older]), []);
  const library = {
    kind: "library",
    id: "exercise-1",
    parent: null,
    archived: false,
    body: { title: "Bridge", category: "Rehab" },
  } as Rec<"library">;
  assert.equal(
    report([older, library], [], {}, wednesday).now.rehab.rows.length,
    1,
  );
});

test("protein compares each fully logged day with the target of that day", () => {
  const food = (id: string, day: string, protein: (number | null)[]) =>
    record("food", id, {
      day,
      title: id,
      slot: "Lunch",
      time: "",
      note: "",
      portions: 1,
      items: protein.map((grams, i) => ({
        name: "Item " + i,
        unit: "g",
        quantity: 100,
        kcal: null,
        carbs: null,
        fat: null,
        fibre: null,
        protein: grams,
      })),
    });
  const target = (from: string, protein: number | null) =>
    record("intake", "target-" + from, {
      from,
      protein,
      kcal: null,
      carbs: null,
      fibre: null,
      fat: null,
      water: null,
      note: "",
    });
  const complete = (day: string) =>
    record("checkin", "checkin-" + day, {
      day,
      kg: null,
      life: null,
      foodComplete: true,
      dayType: "",
    });
  const tuesday = shift(monday, 1);
  const { now, previous } = reportOf([
    target(monday, 80),
    target(wednesday, 120),
    ...[lastMonday, monday, tuesday, wednesday].map(complete),
    // No target was in force yet.
    food("before", lastMonday, [90]),
    food("breakfast", monday, [50]),
    food("dinner", monday, [40]),
    // One item without a value leaves the day unknown.
    food("partial", tuesday, [90, null]),
    food("higher-target", wednesday, [100]),
  ]);
  assert.deepEqual(
    now.protein.rows.map((r) => [r.day, r.v, r.text]),
    [
      [monday, 1, "90 of 80 g"],
      [tuesday, null, "Missing protein values or target"],
      [wednesday, 0, "100 of 120 g"],
    ],
  );
  assert.deepEqual(
    [now.protein.value, now.protein.coverage],
    [50, "1 of 2 fully logged days · 1 missing"],
  );
  assert.deepEqual(
    [previous.protein.value, previous.protein.missing],
    [null, 1],
  );
});

test("a comparison says better or worse only when it can", () => {
  const rides = (now: number, before: number) => [
    ride("now", monday, now),
    ride("before", lastMonday, before),
  ];
  const compare = (
    records: Rec[],
    target?: number,
    baseline?: number,
    modes: Parameters<typeof report>[2] = {},
  ) =>
    compareWeeks(
      report(records, [], modes, wednesday),
      "cycling",
      target,
      baseline,
    );
  assert.equal(compare(rides(30, 20)), "Changed");
  assert.equal(compare(rides(30, 20), 100, 0), "Improved");
  assert.equal(compare(rides(20, 30), 100, 0), "Further away");
  assert.equal(compare(rides(20, 30), 0, 100), "Improved");
  assert.equal(compare(rides(20, 20), 100, 0), "About the same");
  assert.equal(compare(rides(20, 20)), "About the same");
  assert.equal(
    compare([...rides(30, 20), ride("gap", lastMonday, null)], 100, 0),
    "Not enough data",
  );
  // A lighter day in this week explains a lower total, one elsewhere does not.
  for (const mode of ["Minimum", "Recovery"] as const) {
    assert.equal(
      compare(rides(20, 30), 100, 0, { [monday]: mode }),
      "Reduced week",
    );
    assert.equal(
      compare(rides(20, 30), 100, 0, { [lastMonday]: mode }),
      "Further away",
    );
  }
});

test("values are shown with their unit, and unknown is never a zero", () => {
  assert.deepEqual(
    [
      format("weight", null),
      format("weight", 78.4),
      format("sleep", 425.6),
      format("rehab", 50),
      format("career", 2),
      format("cycling", 0),
    ],
    ["No data", "78.4 kg", "7h 6m", "50%", "2", "0 km"],
  );
});

test("rehab counts whole sessions and tells partial from not logged", () => {
  const { now } = reportOf([
    ...session(monday, "Rehab", [{}, {}]),
    ...session(shift(monday, 1), "Rehab", [{}, null]),
    ...session(wednesday, "Rehab", [null, null]),
  ]);
  assert.deepEqual(
    now.rehab.rows.map((r) => r.text),
    [
      "Done · 2 of 2 exercises",
      "Partial · 1 of 2 exercises",
      "Not logged · 0 of 2 exercises",
    ],
  );
  assert.deepEqual(
    [now.rehab.value, now.rehab.coverage],
    [33, "1 of 3 due sessions · 1 missing"],
  );
  // Gym work is not rehab.
  assert.equal(reportOf(session(monday, "Gym", [{}])).now.rehab.rows.length, 0);
});

test("focus and creative time use actual minutes, never planned ones", () => {
  const block = (
    id: string,
    area: string,
    timing: Item["timing"],
    date = monday,
  ): Item => ({
    id,
    title: id,
    area,
    date,
    time: "10:00",
    status: "Done",
    note: "",
    kind: "block",
    timing,
  });
  const { now } = reportOf(
    [],
    [
      block("study", "Learn", { minutes: 90, actual: 75, focused: true }),
      block("film", "Create", { minutes: 60, actual: 30, focused: true }),
      block("edit", "Create", { minutes: 60, actual: 0 }),
      block("reading", "Learn", { minutes: 45, actual: 45 }),
    ],
  );
  assert.deepEqual([now.focus.value, now.focus.coverage], [1.8, "2 blocks"]);
  assert.deepEqual(
    [now.creative.value, now.creative.coverage],
    [0.5, "2 blocks"],
  );
  const missing = reportOf(
    [],
    [block("study", "Learn", { minutes: 90, focused: true })],
  );
  assert.equal(missing.now.focus.value, null);
  assert.equal(missing.now.focus.missing, 1);
});

test("life shows the latest percentage, not an average", () => {
  const update = (day: string, life: number) =>
    record("checkin", "checkin-" + day, {
      day,
      kg: null,
      life,
      foodComplete: false,
      dayType: "",
    });
  const { now } = reportOf([update(wednesday, 60), update(monday, 40)]);
  assert.deepEqual([now.life.value, now.life.coverage], [60, "2 updates"]);
  assert.equal(now.weight.value, null);
});

test("a recorded zero counts, unlike a missing value", () => {
  const { now } = reportOf(
    [
      ride("zero", monday, 0),
      record("checkin", "checkin-" + monday, {
        day: monday,
        kg: null,
        life: 0,
        foodComplete: false,
        dayType: "",
      }),
    ],
    [
      {
        id: "film",
        title: "Film",
        area: "Create",
        date: monday,
        time: "10:00",
        status: "Pending",
        note: "",
        kind: "block",
        timing: { minutes: 60, actual: 0, focused: true },
      },
    ],
  );
  for (const measure of ["cycling", "life", "focus", "creative"] as const)
    assert.deepEqual([now[measure].value, now[measure].missing], [0, 0]);
});

test("archived and later records are left out, and older weeks end on Sunday", () => {
  const rides = [
    ride("now", wednesday, 10),
    { ...ride("removed", wednesday, 99), archived: true },
    ride("tomorrow", shift(wednesday, 1), 99),
    ride("sunday", shift(monday, -1), 7),
    // The first of the eight weeks, and the day before it.
    ride("oldest", shift(monday, -49), 5),
    ride("too-old", shift(monday, -50), 99),
  ];
  const { weeks, starts } = reportOf(rides);
  assert.deepEqual(
    weeks.map((week) => week.cycling.value),
    [5, null, null, null, null, null, 7, 10],
  );
  assert.equal(starts[0], shift(monday, -49));
  // The same history read on that Sunday covers its whole week.
  const sunday = report(rides, [], {}, shift(monday, -1));
  assert.equal(sunday.now.cycling.value, 7);
});

test("one night, one daily check-in and one step can only be saved once", () => {
  const night = {
    day: monday,
    minutes: 400,
    bed: "",
    wake: "",
    quality: null,
    note: "",
  };
  assert(validChanges([record("sleep", "sleep-" + monday, night)]));
  assert(!validChanges([record("sleep", "another", night)]));
  const checkin = {
    day: monday,
    kg: 78,
    life: null,
    foodComplete: false,
    dayType: "" as const,
  };
  assert(validChanges([record("checkin", "checkin-" + monday, checkin)]));
  assert(!validChanges([record("checkin", "another", checkin)]));
  const [plan, step] = session(monday, "Gym", [{}]);
  assert(validChanges([plan, step]));
  assert(!validChanges([plan, { ...step, id: "another" }]));
});

test("nothing recorded reads as unknown for every measure, in every week", () => {
  const { weeks } = reportOf([]);
  assert.equal(weeks.length, 8);
  for (const week of weeks)
    for (const measure of measures) assert.equal(week[measure].value, null);
});

test("a year of month totals includes leap day and preserves weekly comparisons", () => {
  const r = report(
    [
      ride("a", "2024-02-29", 20),
      ride("b", "2024-02-01", 10),
      ride("c", "2024-03-01", 4),
    ],
    [],
    {},
    "2024-03-03",
    undefined,
    undefined,
    true,
  );
  assert.equal(r.starts[0], "2023-04-01");
  assert.equal(r.ends[10], "2024-02-29");
  assert.equal(r.weeks[10].cycling.value, 30);
  assert.equal(r.weeks[11].cycling.value, 4);
  assert.equal(r.now.cycling.value, 24);
});
