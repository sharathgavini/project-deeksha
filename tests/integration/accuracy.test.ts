// Every figure that is worked out from a part of an account has to be the one
// that the whole account gives, on any day a person can look at.
import assert from "node:assert/strict";
import { after, mock, test } from "node:test";
import type { ExerciseLog } from "../../src/contracts/history.ts";
import { listed, olderKinds } from "../../src/contracts/history.ts";
import { categories } from "../../src/contracts/exercises.ts";
import { goalMetrics } from "../../src/contracts/health.ts";
import type { Home, Shared } from "../../src/contracts/household.ts";
import { areas, type Item } from "../../src/contracts/plan.ts";
import { measures } from "../../src/contracts/progress.ts";
import type { Rec } from "../../src/contracts/records.ts";
import { entryList } from "../../web/features/agenda/entryList.ts";
import { stepProgress } from "../../web/features/agenda/routines.ts";
import {
  appointments,
  stageOf,
} from "../../web/features/career/applications.ts";
import {
  between,
  sleepAverage,
  trend,
} from "../../web/features/health/averages.ts";
import { goalProgress } from "../../web/features/health/goalProgress.ts";
import { latest } from "../../web/features/health/healthView.ts";
import {
  ftpOn,
  intensity,
  rideProgress,
} from "../../web/features/health/rideFigures.ts";
import {
  adherence,
  exercises,
  history,
  lastOf,
  lastSession,
} from "../../web/features/health/sessions.ts";
import {
  covered,
  groceries,
  tickId,
} from "../../web/features/household/groceryLines.ts";
import {
  inWeek,
  mealsFor,
  sharedOf,
} from "../../web/features/household/meals.ts";
import {
  dueFrom,
  dueOf,
  dueTopics,
} from "../../web/features/learn/schedule.ts";
import {
  dayFood,
  logsOf,
  recent,
} from "../../web/features/nutrition/intake.ts";
import {
  liftsFrom,
  report,
  type Lift,
} from "../../web/features/progress/progressMetrics.ts";
import { weekProgress } from "../../web/features/progress/weekProgress.ts";
import {
  attachments,
  copyWeek,
  empty,
  resolve,
} from "../../web/features/week/draft.ts";
import { monday, shift, weekOf } from "../../web/shared/dates.ts";
import { active, children } from "../../web/shared/records.ts";
import {
  edgeGoals,
  edgeLibrary,
  edgesOf,
  oldNames,
  type Account,
} from "../fixtures/historyEdges.ts";
import { yearsOf } from "../fixtures/years.ts";
import {
  firstDay,
  Held,
  keyOf,
  openHistory,
  pagesOf,
  sorted,
  type Person,
} from "../helpers/accuracy.ts";

// The last day with logs, a Wednesday. Looking at the same account as if it
// were an earlier day puts everything after it ahead.
const end = "2026-03-18";
const days = [end, "2026-01-01", "2025-11-30", "2025-09-01"];
// Ends of the weeks and days that somebody looks back at.
const looks = (today: string) => {
  const from = firstDay(today);
  return [
    ...new Set([
      today,
      shift(monday(today), -1),
      // The first weeks whose eight weeks begin before what came along.
      shift(from, 48),
      shift(from, 6),
      shift(from, -1),
      // Whole weeks far before it, and the ends of a month and a year.
      shift(from, -71),
      "2025-08-31",
      "2025-03-02",
      "2024-12-31",
    ]),
  ].filter((day) => day <= today);
};

const clock = (today: string) => {
  mock.timers.reset();
  mock.timers.enable({ apis: ["Date"], now: Date.parse(today + "T06:30:00Z") });
};
const db = await openHistory();
after(async () => {
  mock.timers.reset();
  await db.stop();
});
const me = await db.join("first");
const other = await db.join("second");

// The same IDs in both accounts with other contents, so a row of the wrong
// person would show.
const members: [number, number] = [me.owner, other.owner];
const mine = yearsOf({ years: 2, end, seed: 1, members });
const theirs = yearsOf({ years: 1, end, seed: 2, members });
const edges = [...days.map(firstDay), firstDay("2025-03-02")].map(edgesOf);
const joined = (...parts: Account[]): Account => ({
  items: parts.flatMap((p) => p.items),
  modes: Object.assign({}, ...parts.map((p) => p.modes)),
  records: parts.flatMap((p) => p.records),
});
await db.save(
  me,
  joined(
    mine,
    {
      items: [],
      modes: {},
      records: [...edgeLibrary(), ...edgeGoals(shift(end, -1))],
    },
    ...edges,
    oldNames("2024-11-20"),
  ),
);
await db.save(other, theirs);
const whole = await db.complete(me);
const wholeOther = await db.complete(other);

// The lifts that Progress offers, from the latest back.
const liftsOf = (records: Rec[]) =>
  exercises(records, "Gym").filter((e) =>
    e.logs.some((l) => l.body.sets?.some((s) => s.load !== null)),
  );
const askLifts = async (person: Person) =>
  liftsFrom(
    (await person.ask("history", { view: "exercises", category: "Gym" }))
      .exercises,
  );

// All that Progress says about the week that ends on a day.
function progressOf(
  account: Account,
  last: string,
  lift?: string,
  lifts?: Lift[],
) {
  const { records, items, modes } = account;
  const r = report(records, items, modes, last, lift, lifts);
  const week = weekProgress(r, account);
  return {
    lift: r.lift?.item,
    weeks: r.weeks,
    note: week.weeklyNote,
    said: measures.map((m) => [
      m,
      week.state(m),
      week.describe(m),
      week.facts[m],
      r.weeks.map((w) => week.heat(m, w[m].value)),
    ]),
    points: week.goals.map(week.point),
    reflection: week.reflection,
    entries: week.entries,
    checks: week.checks.filter(
      ({ body: { day } }) => day >= r.start && day <= last,
    ),
  };
}
const lanes = ["agenda", "food", "training", "learning", "review"] as const;

for (const today of days)
  test(`Progress says the same on ${today} and looking back from it`, async () => {
    clock(today);
    const held = await Held.open(me, today);
    const lifts = await askLifts(me);
    assert.deepEqual(
      lifts,
      liftsOf(whole.records).map(({ item, title }) => ({ item, title })),
    );
    for (const last of looks(today)) {
      // The eight weeks that end with this one.
      await held.period([...lanes], firstDay(last), last);
      const part = held.rows();
      // The lift that comes first, one with a goal and ones on the edges.
      for (const lift of [undefined, "bench-press", "press", "dip"])
        assert.deepEqual(
          progressOf(part, last, lift, lifts),
          progressOf(whole, last, lift),
          `${lift} on ${last}`,
        );
    }
  });

test("a week far back needs nothing between it and today", async () => {
  clock(end);
  const kept = ["milestone", "intake", "library"];
  for (const last of ["2025-03-02", "2024-12-31", "2025-09-07"]) {
    const held = new Held(me, end);
    await held.period([...lanes], firstDay(last), last);
    const { records, ...rest } = held.rows();
    const part = {
      ...rest,
      records: [
        ...whole.records.filter((r) => kept.includes(r.kind)),
        ...records,
      ],
    };
    assert.deepEqual(
      progressOf(part, last, "press", await askLifts(me)),
      progressOf(whole, last, "press"),
      last,
    );
  }
});

for (const today of days)
  test(`Health says the same on ${today}`, async () => {
    clock(today);
    const { records, items } = (await Held.open(me, today)).rows();
    const goals = goalMetrics.flatMap((metric) =>
      [monday(today), today, shift(today, -30), shift(today, 1)].map(
        (from): Rec<"goal"> => ({
          kind: "goal",
          id: "goal",
          parent: null,
          archived: false,
          body: { metric, value: 1, from, due: "", note: "" },
        }),
      ),
    );
    const figures = (all: Rec[], entries: Item[]) => ({
      goals: goals.map((g) => goalProgress(g, all, entries, today)),
      rehab: [7, 28, 49].map((n) =>
        adherence(all, entries, shift(today, 1 - n), today),
      ),
      sleep: sleepAverage(all, today),
      week: trend(all, today),
      ftps: latest(all, "ftp"),
    });
    assert.deepEqual(
      figures(records, items),
      figures(whole.records, whole.items),
    );
    // The first day that came along is as complete as the last one.
    for (let i = 0; i < 120; i++) {
      const day = shift(today, -i);
      assert.equal(ftpOn(records, day), ftpOn(whole.records, day));
    }
    const from = firstDay(today);
    for (const kind of ["ride", "sleep"] as const)
      assert.deepEqual(
        between(records, kind, from, "9999"),
        between(whole.records, kind, from, "9999"),
      );
  });

for (const kind of listed)
  test(`every ${kind} is listed once, the latest first`, async () => {
    for (const today of days) {
      clock(today);
      const from = firstDay(today);
      const held = await Held.open(me, today);
      const pages = await pagesOf(me, "list", { kind, before: from });
      assert(kind !== "symptom" || pages.length > 1);
      const older = pages.flatMap((p) => p.records) as Rec<typeof kind>[];
      assert(older.every((r) => r.kind === kind && r.body.day < from));
      const all = [...children(whole.records, kind)].reverse() as Rec<
        typeof kind
      >[];
      all.sort((a, b) => b.body.day.localeCompare(a.body.day));
      const rest = all.filter((r) => r.body.day < from);
      assert.deepEqual(older, rest);
      const part = held.add(pages).rows();
      // A list shows blocks and intensity of each, and also what was removed.
      assert.deepEqual(latest(part.records, kind), latest(whole.records, kind));
      assert.deepEqual(
        children(part.records, kind),
        children(whole.records, kind),
      );
      if (kind === "ride")
        assert.deepEqual(
          (older as Rec<"ride">[]).map((r) => intensity(part.records, r.body)),
          (rest as Rec<"ride">[]).map((r) => intensity(whole.records, r.body)),
        );
    }
  });

const foodOf = (records: Rec[], day: string, shared: Rec[]) => {
  const food = dayFood(records, day, shared);
  return {
    food,
    eaten: food.meals.map((m) => logsOf(records, m.id, day)),
    removed: (["meal", "food", "drink", "supplement"] as const).flatMap((k) =>
      (children(records, k) as Rec<"meal">[]).filter((r) => r.body.day === day),
    ),
  };
};
test("a day of food is the same however old it is", async () => {
  for (const today of days) {
    clock(today);
    const from = firstDay(today);
    const held = await Held.open(me, today);
    // Days that came with the account, up to the plans ahead.
    const part = held.rows();
    for (const day of [
      ...weekOf(from),
      ...weekOf(monday(today)),
      today,
      shift(today, 14),
    ])
      assert.deepEqual(
        foodOf(part.records, day, []),
        foodOf(whole.records, day, []),
        day,
      );
    // One older week at a time, each with nothing but its own days.
    for (const start of [shift(from, -7), shift(from, -49), "2024-12-30"]) {
      const old = await Held.open(me, today);
      await old.period(["food"], start, shift(start, 6));
      const { records } = old.rows();
      for (const day of weekOf(start))
        assert.deepEqual(
          foodOf(records, day, []),
          foodOf(whole.records, day, []),
          day,
        );
    }
  }
});

test("what was eaten on another day stays with its meal", async () => {
  // Without the edges this would pass with a rule that only looks at days.
  const moved = whole.records.filter((r) => {
    if (r.kind !== "food" || !r.parent) return false;
    const meal = whole.records.find(
      (m) => m.kind === "meal" && m.id === r.parent,
    );
    return (meal as Rec<"meal">).body.day !== r.body.day;
  });
  assert(moved.length > 50);
  const [page] = await pagesOf(me, "period", {
    lanes: ["food"],
    from: firstDay(end),
    to: firstDay(end),
  });
  const ids = page.records.map((r) => r.id);
  const own = (id: string) => `edge-${firstDay(end)}-${id}`;
  for (const id of [
    "meal-ahead",
    "food-ahead-0",
    "food-ahead-14",
    "meal-behind",
  ])
    assert(ids.includes(own(id)), id);
  for (const id of [
    "food-behind--1",
    "food-removed--2",
    "meal-gone",
    "food-of-gone",
  ])
    assert(ids.includes(own(id)), id);
});

test("a removed log brings its block along too", async () => {
  const from = firstDay(end);
  const { items, records } = (await Held.open(me, end)).rows();
  for (const category of categories) {
    const id = `edge-${from}-${category}-lost`;
    assert.equal(items.find((i) => i.id === id)?.date, shift(from, -1));
    const plan = children(records, "plan").find((p) => p.body.entry === id)!;
    assert.deepEqual(
      children(records, "progress", plan.id).map((l) => l.archived),
      [true],
    );
  }
});

test("every covered block shows its steps, rides and links", async () => {
  const blockOf = (records: Rec[], entry: string) => {
    const of = <K extends "ride" | "symptom" | "rideTarget" | "study" | "prep">(
      kind: K,
    ) =>
      (children(records, kind) as Rec<"study">[]).filter(
        (r) => r.body.entry === entry,
      );
    const plans = children(records, "plan").filter(
      (p) => p.body.entry === entry,
    );
    const preps = of("prep");
    const rounds = children(records, "round").filter((r) =>
      preps.some((p) => p.parent === r.id),
    );
    const applications = children(records, "application").filter((a) =>
      rounds.some((r) => r.parent === a.id),
    );
    return {
      plans,
      logs: plans.map((p) => children(records, "progress", p.id)),
      links: [of("ride"), of("symptom"), of("rideTarget"), of("study"), preps],
      topics: of("study").map((s) =>
        records.find((r) => r.kind === "topic" && r.id === s.parent),
      ),
      rounds,
      applications,
      postings: children(records, "posting").filter((p) =>
        applications.some((a) => a.parent === p.id),
      ),
    };
  };
  for (const today of days) {
    clock(today);
    const from = firstDay(today);
    const held = await Held.open(me, today);
    const old = shift(from, -21);
    await held.period(["agenda"], old, shift(old, 6));
    const part = held.rows();
    const inside = ({ date }: Item) =>
      date >= from || (date >= old && date <= shift(old, 6));
    const expected = whole.items.filter(inside);
    assert.deepEqual(part.items.filter(inside), expected);
    const texts = (records: Rec[]) => [
      stepProgress(records),
      rideProgress(records),
    ];
    const [is, was] = [texts(part.records), texts(whole.records)];
    // Everything of ten weeks for the edges, and one block in nine besides.
    for (const { id } of expected.filter(
      (item, i) => item.id.startsWith("edge-") || i % 9 === 0,
    ))
      assert.deepEqual(
        [blockOf(part.records, id), is.map((t) => t.get(id))],
        [blockOf(whole.records, id), was.map((t) => t.get(id))],
        id,
      );
    for (const { id } of expected)
      for (const i of [0, 1]) assert.equal(is[i].get(id), was[i].get(id), id);
    // Blocks outside that came along are as complete as the ones inside.
    for (const plan of children(part.records, "plan"))
      assert.equal(
        is[0].get(plan.body.entry),
        was[0].get(plan.body.entry),
        plan.id,
      );
    for (const [day, mode] of Object.entries(whole.modes))
      if (inside({ date: day } as Item)) assert.equal(part.modes[day], mode);
  }
});

test("every topic is due on the same day after as many attempts", async () => {
  const { start } = await Held.open(me, end);
  const logs = new Map<string, Rec<"log">[]>();
  for (const log of children(whole.records, "log"))
    logs.set(log.parent!, [...(logs.get(log.parent!) ?? []), log]);
  const topics = children(whole.records, "topic");
  assert(topics.length > 500);
  for (const topic of topics) {
    const own = logs.get(topic.id) ?? [];
    const { attempts, recalls } = start.topics[topic.id] ?? {
      attempts: 0,
      recalls: [],
    };
    assert.equal(dueFrom(start.topics, topic), dueOf(own, topic), topic.id);
    assert.equal(
      attempts,
      own.filter((l) => active(l) && l.body.type === "Attempt").length,
    );
    assert(recalls.every((l) => l.parent === topic.id && active(l)));
  }
  for (const today of days) {
    clock(today);
    const due = dueTopics(whole.records).map((t) => t.id);
    const now = await Held.open(me, today);
    assert.deepEqual(
      dueTopics(now.rows().records, now.start.topics).map((t) => t.id),
      due,
    );
    assert(due.length > 10);
  }
  // Every topic itself is here, and so is each of its logs when it is opened.
  assert.deepEqual(
    (await Held.open(me, end))
      .rows()
      .records.filter((r) => r.kind === "topic")
      .map(keyOf),
    topics.map(keyOf),
  );
  for (const topic of [
    ...topics.filter((t) => t.id.startsWith("edge-")),
    ...topics.filter((t) => t.id.startsWith("gap-")).slice(0, 5),
    ...topics.slice(0, 5),
  ]) {
    const held = new Held(me, end).add(
      await pagesOf(me, "topic", { id: topic.id }),
    );
    const { records } = held.rows();
    assert.deepEqual(children(records, "log"), logs.get(topic.id) ?? []);
    assert.deepEqual(
      children(records, "round").filter((r) => r.id === topic.parent),
      children(whole.records, "round").filter((r) => r.id === topic.parent),
    );
  }
});

test("interviews and applications are the same", async () => {
  for (const today of days) {
    clock(today);
    const held = await Held.open(me, today);
    assert.deepEqual(
      appointments(held.rows().records),
      appointments(whole.records),
    );
  }
  const all = new Held(me, end).add(await pagesOf(me, "career", {}));
  const { records } = all.rows();
  const career = ["posting", "application", "stage", "round"];
  assert.deepEqual(
    records.filter((r) => career.includes(r.kind)),
    whole.records.filter((r) => career.includes(r.kind)),
  );
  for (const { id } of children(records, "application"))
    assert.deepEqual(stageOf(records, id), stageOf(whole.records, id));
});

// The answers of one exercise until there are no more, or enough of them.
async function logsFrom(
  request: {
    item: string;
    category?: (typeof categories)[number];
    until?: string;
    before?: string;
    log?: string;
  },
  enough: (logs: ExerciseLog[]) => boolean = () => false,
) {
  const logs: ExerciseLog[] = [];
  for (let next = request; ;) {
    const answer: { logs: ExerciseLog[]; more: boolean } = await me.ask(
      "history",
      { view: "exercise", ...next },
    );
    const known = new Set(logs.map((l) => l.log.id));
    const added = answer.logs.filter((l) => !known.has(l.log.id));
    logs.push(...added);
    if (!answer.more || enough(logs)) return logs;
    assert(added.length, "no older logs, but more to come");
    const { until, log, ...rest } = next;
    next = { ...rest, before: added.at(-1)!.log.body.day };
  }
}

test("exercises are listed with the sessions of all the years", async () => {
  for (const category of categories) {
    const { exercises: listedNow } = await me.ask("history", {
      view: "exercises",
      category,
    });
    const expected = exercises(whole.records, category);
    assert(expected.length > 5);
    assert.deepEqual(
      listedNow,
      expected.map(({ item, title, logs, sessions }) => ({
        item,
        title,
        sessions: sessions.length,
        loaded: logs.some((l) => l.body.sets?.some((s) => s.load !== null)),
        last: logs[0],
        before: sessions[1]?.[0] ?? null,
      })),
    );
    for (const { item, logs } of expected)
      assert.deepEqual(
        (await logsFrom({ item, category })).map((l) => l.log),
        logs,
      );
  }
});

test("a log is compared with the same earlier session", async () => {
  // All that the calculation reads, without the thousands of other records.
  const records = whole.records.filter((r) =>
    ["plan", "progress", "library"].includes(r.kind),
  );
  const from = firstDay(end);
  const held = (await Held.open(me, end)).rows().records;
  const known = new Set(children(held, "plan").map((p) => p.id));
  const all = history(records);
  const steps = new Map<string, typeof all>();
  for (const row of all)
    steps.set(row.step.item, [...(steps.get(row.step.item) ?? []), row]);
  let compared = 0;
  for (const [item, rows] of steps) {
    const complete = await logsFrom({ item });
    assert.deepEqual(
      complete.map(({ seq, ...l }) => l),
      rows.map(({ log, plan, step, category }) => ({
        log,
        entry: plan.body.entry,
        title: step.title,
        category,
      })),
      item,
    );
    // The latest, everything at one edge and a few of the others.
    const chosen = rows.filter(
      (r, i) =>
        i < 2 || i % 150 === 0 || r.log.id.startsWith("edge-" + firstDay(end)),
    );
    for (const { plan, step, log } of chosen)
      for (const day of new Set([
        log.body.day,
        shift(log.body.day, 1),
        shift(log.body.day, -8),
        plan.body.day,
      ])) {
        const own = plan.id + "-" + step.key;
        const found = await logsFrom(
          { item, until: day, log: own },
          (logs) => !!lastOf(logs, plan, step, day),
        );
        assert.deepEqual(
          lastOf(found, plan, step, day),
          lastSession(records, plan, step, day),
          `${own} on ${day}`,
        );
        // The form asks for nothing when the days that are here have one.
        const here = known.has(plan.id)
          ? lastSession(held, plan, step, day)
          : undefined;
        if (here && here.body.day >= from)
          assert.deepEqual(here, lastSession(records, plan, step, day), own);
        compared++;
      }
  }
  assert(compared > 100);
});

test("drinks and supplements to log again are the latest of all the years", async () => {
  for (const [person, all] of [
    [me, whole],
    [other, wholeOther],
  ] as const) {
    for (const today of days) {
      const held = await Held.open(person, today);
      const { records } = held.rows();
      const { drinks, supplements } = held.start.suggested;
      assert.deepEqual(
        recent(records, "drink", 4, drinks),
        recent(all.records, "drink"),
      );
      assert.deepEqual(
        recent(records, "supplement", 4, supplements),
        recent(all.records, "supplement"),
      );
    }
    const { suggested } = (await Held.open(person, end)).start;
    assert.deepEqual(suggested.drinks, recent(all.records, "drink", 8));
    assert.deepEqual(
      suggested.supplements,
      recent(all.records, "supplement", 8),
    );
    assert.deepEqual(
      suggested.bodyParts.toSorted(),
      [
        ...new Set(children(all.records, "symptom").map((r) => r.body.area)),
      ].sort(),
    );
  }
  assert.equal(recent(whole.records, "drink", 8).length, 8);
});

test("an old week is copied with everything attached to it", async () => {
  clock(end);
  const start = shift(monday(end), 28);
  const { weeks } = await me.ask("history", { view: "weeks", before: start });
  const expected = [
    ...new Set(
      whole.items
        .filter((i) => i.date && i.date < start && i.kind && i.kind !== "goal")
        .map((i) => monday(i.date)),
    ),
  ]
    .sort()
    .reverse()
    .slice(0, 12);
  assert.deepEqual(weeks, expected);
  // A year and more back too, which the list no longer offers.
  for (const from of [...weeks, monday("2025-01-05"), "2024-12-30"]) {
    const held = await Held.open(me, end);
    await held.period(["agenda"], from, shift(from, 6));
    const copied = ({ items, modes, records }: Account) => {
      const data = { items, modes };
      const draft = copyWeek(data, records, empty, from, start, end);
      return {
        draft,
        added: resolve(data, draft).added,
        // New ones get an ID of their own each time.
        attached: attachments(data, records, draft).map(({ id, ...r }) => r),
      };
    };
    const was = copied(whole);
    assert(was.attached.length > 3, from);
    assert.deepEqual(copied(held.rows()), was, from);
  }
});

// Entries that come with the account because of what they are.
const alwaysHere = (from: string) => (i: Item) =>
  i.date >= from ||
  (i.status === "Pending" && (!i.date || !i.kind || i.kind === "goal"));

test("lists of entries in pages hold what the whole list holds", async () => {
  const ids = (items: Item[]) => items.map((i) => i.id);
  const newest = (items: Item[]) =>
    items.toSorted(
      (a, b) =>
        Number(!a.date) - Number(!b.date) || b.date.localeCompare(a.date),
    );
  for (const today of days) {
    clock(today);
    const { from, start } = await Held.open(me, today);
    const list = (account: Account, view: string, search = "") =>
      ids(
        entryList(account.items, account.records, { view, date: today, search })
          .visible,
      );
    const part = (await Held.open(me, today)).rows();
    assert.deepEqual(list(part, "Today"), list(whole, "Today"));
    assert.deepEqual(list(part, "Progress"), list(whole, "Progress"));
    for (const area of areas) {
      const pages = await pagesOf(me, "entries", { area, from });
      const older = pages.flatMap((p) => p.items);
      const core = alwaysHere(from);
      assert(older.every((i) => i.area === area && !core(i)));
      assert.deepEqual(
        older.map((i) => i.date),
        newest(older).map((i) => i.date),
        "the latest day first and the ones without a day last",
      );
      assert.equal(start.older.areas.includes(area), older.length > 0, area);
      // Planner lists every area by day, which has a check of its own below.
      if (area === "Planner") continue;
      // A few came with a log of these weeks already.
      const known = new Set(ids(older));
      const others = part.items.filter((i) => !known.has(i.id));
      const all = { ...part, items: sorted([...others, ...older]) };
      assert.deepEqual(list(all, area), list(whole, area), area);
    }
    const dated = whole.items.filter((i) => i.date && i.date < from);
    assert.equal(start.older.entry, dated[0]?.date ?? "");
    assert.deepEqual(
      start.older.kinds.toSorted(),
      olderKinds
        .filter((kind) =>
          (children(whole.records, kind) as Rec<"ride">[]).some(
            (r) => r.body.day < from,
          ),
        )
        .sort(),
    );
  }
  // Planner goes back in periods. Together they are the whole of it.
  clock(end);
  const held = await Held.open(me, end);
  await held.period(["agenda"], "2025-08-11", held.from);
  await held.period(["agenda"], "2024-01-01", "2025-08-10");
  const planner = { view: "Planner", date: end, search: "" };
  const all = held.rows();
  assert.deepEqual(
    entryList(all.items, all.records, planner),
    entryList(whole.items, whole.records, planner),
  );
  // One part at a time, as the screen turns them.
  for (let last = shift(held.from, -1); last > "2024-06-01";) {
    const range = { from: shift(last, -55), to: last };
    const one = await Held.open(me, end);
    const { items, records } = (
      await one.period(["agenda"], range.from, range.to)
    ).rows();
    const shown = entryList(items, records, {
      ...planner,
      date: range.from,
      until: range.to,
    });
    const expected = entryList(
      whole.items.filter((i) => i.date >= range.from && i.date <= range.to),
      whole.records,
      { ...planner, date: range.from, until: range.to },
    );
    assert.deepEqual(shown.visible, expected.visible);
    for (const { id } of shown.visible)
      assert.equal(shown.progress.get(id), expected.progress.get(id), id);
    last = shift(last, -56);
  }
  for (const search of [
    "100%",
    "%",
    "_",
    "snake_case",
    "back\\slash",
    "\\",
    "école",
    "ÉCOLE",
    '"quoted"',
    "it's",
    // Over the end of the title into the note.
    "of it marker",
    "ENDS with",
    "receipt",
    "gym session",
    "nothing like this",
  ]) {
    const pages = await pagesOf(me, "entries", { text: search });
    const found = pages.flatMap((p) => p.items);
    const expected = entryList(whole.items, whole.records, {
      ...planner,
      search,
    }).visible;
    assert.deepEqual(ids(sorted(found)), ids(sorted(expected)), search);
    assert.deepEqual(
      found.map((i) => i.date),
      newest(found).map((i) => i.date),
    );
  }
});

test("what is pending or kept comes along whatever its day", async () => {
  for (const today of days) {
    clock(today);
    const core = alwaysHere(firstDay(today));
    const { items, records } = (await Held.open(me, today)).rows();
    const held = new Set(items.map((i) => i.id));
    assert.deepEqual(
      whole.items.filter((i) => core(i) && !held.has(i.id)),
      [],
    );
    const laned = new Set([
      ...["plan", "progress", "rideTarget", "study", "prep", "meal", "food"],
      ...["drink", "supplement", "ride", "sleep", "symptom", "log"],
      ...["checkin", "reflection", "posting", "application", "stage", "round"],
    ]);
    const kept = (all: Rec[]) => all.filter((r) => !laned.has(r.kind));
    assert.deepEqual(kept(records), kept(whole.records));
  }
  const old = [
    whole.records.find((r) => r.kind === "drink")!,
    whole.records.find((r) => r.kind === "stage")!,
  ];
  const entry = whole.items.find((i) => i.date && i.status === "Done")!;
  const { items, records } = (
    await Held.open(me, end, [
      ...old.map(({ kind, id }) => ({ kind, id })),
      { kind: "entry", id: entry.id },
    ])
  ).rows();
  assert(items.some((i) => i.id === entry.id));
  for (const r of old) assert(records.some((x) => keyOf(x) === keyOf(r)));
});

test("a value that was not recorded is never counted as zero", async () => {
  clock(end);
  const from = firstDay(end);
  const { records } = (await Held.open(me, end)).rows();
  // Counted by hand from what the page holds, against the rows as saved.
  const unknown = (all: Rec[]) =>
    (children(all, "ride") as Rec<"ride">[]).filter(
      (r) => active(r) && r.body.day >= from && r.body.km === null,
    ).length;
  assert(unknown(records) > 0);
  assert.equal(unknown(records), unknown(whole.records));
  const r = report(records, [], {}, end);
  assert.equal(
    r.weeks.reduce((n, w) => n + w.cycling.missing, 0),
    unknown(whole.records),
  );
  // A day with only an unknown nutrient has no total of it, and a week far
  // before the first record has no figures at all.
  const eaten = dayFood(records, from).eaten;
  assert.equal(
    eaten.fibre.missing,
    dayFood(whole.records, from).eaten.fibre.missing,
  );
  const held = new Held(me, end);
  await held.period([...lanes], "2023-01-02", "2023-02-26");
  const before = held.rows();
  assert.deepEqual(before, { items: [], modes: {}, records: [] });
  const { now } = report([], [], {}, "2023-02-26");
  assert(measures.every((m) => now[m].value === null));
});

test("no answer holds a row of another person", async () => {
  const contents = ({ items, records }: Account) =>
    new Map<string, unknown>([
      ...items.map((i) => ["entry/" + i.id, i] as const),
      ...records.map((r) => [keyOf(r), r] as const),
    ]);
  const own = contents(wholeOther);
  const strange = [...contents(whole)].filter(([key]) => !own.has(key));
  assert(strange.length > 1000);
  const held = await Held.open(other, end, [
    {
      kind: "entry",
      id: strange.find(([k]) => k.startsWith("entry/"))![0].slice(6),
    },
    ...whole.records
      .filter((r) => !own.has(keyOf(r)))
      .slice(0, 50)
      .map(({ kind, id }) => ({ kind, id })),
  ]);
  await held.period([...lanes], shift(end, -760), end);
  held.add(await pagesOf(other, "career", {}));
  for (const area of areas)
    held.add(await pagesOf(other, "entries", { area, from: held.from }));
  held.add(await pagesOf(other, "entries", { text: "e" }));
  for (const kind of listed)
    held.add(await pagesOf(other, "list", { kind, before: "2027-01-01" }));
  const topic = whole.records.find(
    (r) => r.kind === "topic" && !own.has(keyOf(r)),
  )!;
  const refused = await other.send("history", { view: "topic", id: topic.id });
  if (refused.status === 200)
    assert.deepEqual((await refused.json()).records, []);
  // Everything is theirs, and by now it is all of it.
  const is = held.rows();
  assert.deepEqual(is.items, wholeOther.items);
  assert.deepEqual(is.records, wholeOther.records);
  assert.deepEqual(is.modes, wholeOther.modes);
  for (const category of categories) {
    const { exercises: theirsNow } = await other.ask("history", {
      view: "exercises",
      category,
    });
    assert.deepEqual(
      theirsNow.map((e: { item: string; sessions: number }) => [
        e.item,
        e.sessions,
      ]),
      exercises(wholeOther.records, category).map((e) => [
        e.item,
        e.sessions.length,
      ]),
    );
  }
  const topics = Object.keys(held.start.topics);
  assert(topics.every((id) => own.has("topic/" + id)));
});

test("a year read in one period has the rows of a year", async () => {
  const all = await Held.open(me, end);
  const pages = await pagesOf(me, "period", {
    lanes: [...lanes],
    from: "2025-02-01",
    to: "2026-01-25",
  });
  assert(pages.length > 1);
  await all.period([...lanes], "2024-01-01", end);
  all.add(await pagesOf(me, "career", {}));
  for (const area of areas)
    all.add(await pagesOf(me, "entries", { area, from: all.from }));
  const { items, modes, records } = whole;
  assert.deepEqual(all.rows(), { items, modes, records });
});

test("both members see the dishes, ticks and groceries of every week", async () => {
  clock(end);
  await me.ask("home", { action: "start" });
  const { code } = await me.ask("home", { action: "invite" });
  let { home }: { home: Home } = await other.ask("home", {
    action: "join",
    code,
  });
  const ticks = mine.shared.filter((s) => s.kind === "tick");
  const plans = mine.shared.filter((s) => s.kind !== "tick");
  for (let i = 0; i < plans.length; i += 100) {
    const changes = plans.slice(i, i + 100);
    const { rev } = await me.ask("share", {
      home: home.id,
      rev: home.rev,
      changes,
    });
    home = { ...home, rev };
  }
  // Both people tick. The last weeks and some of a year ago are enough.
  const ticked = ticks.filter(
    ({ body: { week } }) =>
      week >= shift(monday(end), -35) ||
      (week >= "2025-02-24" && week < "2025-03-24"),
  );
  for (const [n, { id, body }] of ticked.entries())
    await (n % 2 ? me : other).ask("tick", {
      home: home.id,
      id,
      body,
      client: "phone",
      n: n + 1,
    });
  const shared = await db.shared(home.id);
  assert.equal(shared.length, plans.length + ticked.length);

  const from = shift(monday(end), -14);
  for (const person of [me, other]) {
    const answer = await person.ask("home", { id: 0, rev: 0, ticks: 0, from });
    const now: Home = answer.home;
    assert.equal(now.from, from);
    assert.equal(now.me, person.owner);
    const complete = { ...now, shared };
    assert.deepEqual(sharedOf(now, "template"), sharedOf(complete, "template"));
    const week = (of: Home, start: string) => ({
      dishes: inWeek(of, start),
      lines: groceries(of, start).map((line) => {
        const tick = sharedOf(of, "tick").find(
          (t) => t.id === tickId(start, line),
        );
        return { line, tick, covered: covered(line, tick?.body) };
      }),
      days: weekOf(start).map((day) =>
        dayFood([], day, mealsFor(of)).meals.map((m) => m.body),
      ),
    });
    for (const start of [-14, -7, 0, 7, 14].map((n) => shift(monday(end), n)))
      assert.deepEqual(week(now, start), week(complete, start), start);
    // Earlier weeks, eight at a time and one by one.
    for (const [first, last] of [
      [shift(from, -56), shift(from, -1)],
      ["2025-02-24", "2025-03-23"],
      ["2025-03-03", "2025-03-09"],
      ["2024-12-30", "2025-01-05"],
    ]) {
      const { earlier } = await person.ask("home", {
        weeks: { from: first, to: last },
      });
      assert.equal(earlier.id, home.id);
      const inside: Shared[] = earlier.shared;
      assert.equal(
        new Set(inside.map((s) => s.kind + s.id)).size,
        inside.length,
      );
      const then = { ...now, shared: inside };
      for (let start = first; start < last; start = shift(start, 7))
        assert.deepEqual(week(then, start), week(complete, start), start);
      assert.deepEqual(
        inside,
        shared.filter((s) =>
          s.kind === "dish"
            ? s.body.day >= first && s.body.day <= last
            : s.kind === "tick" && s.body.week >= first && s.body.week <= last,
        ),
      );
    }
    assert(week(complete, "2025-03-03").lines.some((l) => l.covered));
  }
});
