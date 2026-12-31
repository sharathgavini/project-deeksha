// What a page asks for, and what belongs to it: whole pages without gaps, rows
// that need each other, and nothing of anyone else.
import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import type { Account } from "../../src/contracts/api.ts";
import {
  maxRows,
  maxText,
  type HistoryRequest,
  type HistoryView,
  type HistoryViews,
  type Page,
  type Ref,
} from "../../src/contracts/history.ts";
import type { Item } from "../../src/contracts/plan.ts";
import type { Bodies, Kind, Rec } from "../../src/contracts/records.ts";
import type { SharedChange } from "../../src/contracts/household.ts";
import type { Query } from "../../src/db/database.ts";
import { exerciseLogs } from "../../src/health/exerciseHistory.ts";
import { readPage } from "../../src/db/rows.ts";
import { daysOf, entryRows } from "../../src/planning/selections.ts";
import { exercises, history } from "../../web/features/health/sessions.ts";
import { monday, shift, day as today } from "../../web/shared/dates.ts";
import { hasOlder } from "../../web/shared/history.ts";
import { eaten, meal, oats, porridge } from "../fixtures/nutrition.ts";
import { dish, oats as sharedOats } from "../fixtures/household.ts";
import { lifted, logsOf, planOf } from "../fixtures/replaced.ts";
import { item, make, ride, sleep } from "../fixtures/training.ts";
import { yearsOf } from "../fixtures/years.ts";
import { fill, savedBy, postgresUrl } from "../helpers/database.ts";
import { startServer } from "../helpers/server.ts";

// A Monday. The account starts here in most tests.
const from = "2026-03-02";
const before = (days: number) => shift(from, -days);

async function open(t: TestContext) {
  const server = await startServer();
  t.after(server.stop);
  const person = async (name: string) => {
    const cookie = await server.join(name);
    const send = (path: string, body: object) =>
      server.call(path, body, cookie);
    const ask = async <T>(path: string, body: object): Promise<T> => {
      const answer = await send(path, body);
      assert.equal(answer.status, 200, path + JSON.stringify(body));
      return answer.json();
    };
    const { id: owner } = await ask<Account>("read", { from });
    const view = <V extends HistoryView>(
      name: V,
      request: HistoryViews[V]["request"],
    ) =>
      ask<HistoryViews[V]["response"]>("history", { view: name, ...request });
    return {
      owner,
      cookie,
      send,
      ask,
      view,
      fill: (rows: Parameters<typeof fill>[2]) => fill(server.db, owner, rows),
      saved: () => savedBy(server.db, owner),
      open: (keep?: Ref[]) => ask<Account>("read", { from, keep }),
      // Every page of a view.
      pages: async (request: HistoryRequest) => {
        const pages: Page[] = [];
        for (let after: string | null | undefined; after !== null;) {
          const page = await ask<Page>("history", { ...request, after });
          pages.push(page);
          after = page.next;
        }
        return pages;
      },
    };
  };
  return { server, person };
}
const keyOf = (r: { kind: string; id: string }) => r.kind + "/" + r.id;
// Entries and records by name, in the order in which they came.
const names = (page: Pick<Page, "items" | "records">) => [
  ...page.items.map((i) => "entry/" + i.id),
  ...page.records.map(keyOf),
];
const namesOf = ({ data, records }: Account) =>
  names({ items: data?.items ?? [], records });
const same = (actual: string[], expected: string[]) =>
  assert.deepEqual(actual.toSorted(), expected.toSorted());
const old = (r: Rec) => ({ ...r, archived: true }) as Rec;
const drinkOf = (id: string, day: string, note = "", title = "Water") =>
  make("drink", id, {
    ...{ day, time: "", title, note },
    ...{ ml: 250, sodium: null, potassium: null, magnesium: null },
  });
const linkTo = (
  kind: "study" | "prep",
  id: string,
  entry: string,
  parent: string,
) => make(kind, id, { entry }, parent);
const target = (id: string, entry: string) =>
  make("rideTarget", id, {
    ...{ entry, day: before(1), km: 20 },
    ...{ minutes: null, power: null, note: "" },
  });
const symptom = (id: string, day: string, entry = "", area = "Knee") =>
  make("symptom", id, {
    ...{ day, time: "", area, type: "Pain" as const },
    ...{ severity: 2, when: "" as const, entry, note: "" },
  });
const topic = (id: string, parent: string | null = null) =>
  make(
    "topic",
    id,
    {
      ...{ subject: "Systems", title: id, cue: "", learned: before(90) },
      ...{ minutes: null, confidence: null, notebook: "", link: "" },
      mistakes: "",
    },
    parent,
  );
const log = (
  id: string,
  parent: string,
  day: string,
  more: Partial<Bodies["log"]> = {},
) =>
  make(
    "log",
    id,
    {
      ...{ type: "Recall" as const, day, passed: true, independent: true },
      ...{ direction: "" as const, minutes: null, note: "" },
      ...more,
    },
    parent,
  );
const routine = make("routine", "routine", {
  ...{ title: "Routine", area: "Health", objective: "" },
  steps: [{ item: "press", amount: "", minutes: null }],
});
// A job with an application, its stages and its rounds.
function job(
  name: string,
  {
    stages = [],
    rounds = [],
  }: {
    stages?: [Bodies["stage"]["stage"], string][];
    rounds?: [Bodies["round"]["outcome"], string][];
  },
): Rec[] {
  const url = "https://jobs.example/" + name;
  const plain = { city: "", work: "", pay: "", source: "", provider: "" };
  return [
    make("posting", "job-" + name, {
      ...{ role: "Engineer", company: "Forma", ...plain, externalId: "" },
      ...{ url, canonical: "jobs.example/" + name, description: "" },
      ...{ gaps: "", notes: "" },
    }),
    make(
      "application",
      "app-" + name,
      {
        ...{ channel: "Direct" as const, cv: "", referral: "", contact: "" },
        ...{ step: "", followUp: "", offer: null },
      },
      "job-" + name,
    ),
    ...stages.map(([stage, day], i) =>
      make(
        "stage",
        `stage-${name}-${i}`,
        { stage, day, note: "" },
        "app-" + name,
      ),
    ),
    ...rounds.map(([outcome, day], i) =>
      make(
        "round",
        `round-${name}-${i}`,
        {
          ...{ title: "Call", day, time: "10:00", zone: "Asia/Kolkata" },
          ...{ minutes: 30, link: "", interviewer: "", prep: "", outcome },
          ...{ questions: "", feedback: "", mistakes: "" },
        },
        "app-" + name,
      ),
    ),
  ];
}

test("pages hold as many rows as allowed and miss or repeat none, also within one day", async (t) => {
  const { person } = await open(t);
  const ann = await person("ann");
  const drinks = (count: number, start = 0) =>
    Array.from({ length: count }, (_, i) => drinkOf("d" + (start + i), from));
  const request = {
    view: "period",
    lanes: ["food"],
    from,
    to: from,
  } as const satisfies HistoryRequest;
  await ann.fill({ records: drinks(maxRows - 1) });
  const sizes = async () =>
    (await ann.pages({ ...request, lanes: ["food"] })).map(
      (p) => p.records.length,
    );
  assert.deepEqual(await sizes(), [maxRows - 1]);
  await ann.fill({ records: drinks(1, maxRows) });
  assert.deepEqual(await sizes(), [maxRows]);
  await ann.fill({ records: drinks(3, maxRows + 1) });
  const pages = await ann.pages({ ...request, lanes: ["food"] });
  assert.deepEqual(
    pages.map((p) => p.records.length),
    [maxRows, 3],
  );
  assert.deepEqual(
    pages.flatMap((p) => p.records),
    (await ann.saved()).records,
  );
  const seqs = pages.flatMap((p) => p.seqs);
  assert.deepEqual(
    seqs,
    seqs.toSorted((a, b) => a - b),
  );
  // The account itself continues in the same way.
  const first = await ann.open();
  assert.equal(first.records.length, maxRows);
  assert(first.next);
  const second = await ann.ask<Account>("read", { from, after: first.next });
  assert.equal(second.next, null);
  assert.equal(second.from, from);
  assert.deepEqual(
    [...first.records, ...second.records],
    (await ann.saved()).records,
  );
  // A row that is added while someone pages does not shift the others.
  const [start] = pages;
  await ann.fill({ records: [drinkOf("late", from)] });
  const rest = await ann.view("period", {
    ...{ ...request, lanes: ["food"] },
    after: start.next!,
  });
  assert.deepEqual(
    rest.records.map((r) => r.id),
    [...pages[1].records.map((r) => r.id), "late"],
  );
  assert(rest.rev > start.rev);
});

test("a page of long notes stops at its amount of text, and one row always fits", async (t) => {
  const { person } = await open(t);
  const ann = await person("ann");
  // Hard to compress, so what the database knows about the size matters too.
  const words = (n: number, length: number) =>
    Array.from({ length }, (_, i) =>
      ((i * 7919 + n * 104729) % 1679616).toString(36).slice(0, 1),
    ).join("");
  const records = Array.from({ length: 180 }, (_, i) =>
    drinkOf("d" + i, from, i % 2 ? words(i, 20000) : "é".repeat(20000)),
  );
  const huge = "x".repeat(maxText + 1000);
  const items = [1, 2, 3].map((n) =>
    item("huge" + n, from, { note: huge + n, time: "" }),
  );
  await ann.fill({ items, records });
  const pages = await ann.pages({
    ...{ view: "period", lanes: ["agenda", "food"], from, to: from },
  });
  assert.deepEqual(
    pages.slice(0, 3).map((p) => [p.items.length, p.records.length]),
    [
      [1, 0],
      [1, 0],
      [1, 0],
    ],
  );
  for (const page of pages.slice(3))
    assert(JSON.stringify(page.records).length < maxText + maxRows);
  assert(pages[3].records.length > 60);
  assert.deepEqual(
    pages.flatMap((p) => p.records),
    records,
  );
  // Entries page by the same amount, the latest first.
  const found = await ann.pages({ view: "entries", text: "XXX" });
  assert.deepEqual(
    found.map((p) => p.items.map((i) => i.id)),
    [["huge3"], ["huge2"], ["huge1"]],
  );
});

test("days of the agenda bring whole blocks, and what a block brings brings no more", async (t) => {
  const { person } = await open(t);
  const ann = await person("ann");
  const items = [
    item("inside", from),
    item("late", before(3)),
    item("early", shift(from, 9)),
    item("prepares", from, { title: "Prepare" }),
    item("unrelated", before(3)),
    item("also-done", before(4)),
    item("blank", "", { kind: undefined, timing: undefined }),
  ];
  const plans = [
    planOf("p-inside", items[0], "Gym", ["press", "row"]),
    planOf("p-inside-old", items[0], "Gym", ["press"], true),
    planOf("p-late", items[1], "Gym", ["press", "row"]),
    planOf("p-early", items[2], "Gym", ["press"]),
    planOf("p-unrelated", items[4], "Gym", ["press"]),
    planOf("p-late-old", items[1], "Gym", ["press"], true),
  ];
  const [inside, insideOld, late, early, unrelated, lateOld] = plans;
  const belongs: Rec[] = [
    ...plans.filter((p) => p !== unrelated),
    // The day of a log decides, whichever block it is for.
    ...logsOf(inside, before(20), [{}, null]),
    ...logsOf(insideOld, before(20), [{ state: "Pending" }]),
    ...logsOf(late, from, [{}, null]),
    ...logsOf(late, before(3), [null, {}]),
    ...logsOf(early, from, [{}]).map(old),
    ...logsOf(lateOld, before(3), [{}]),
    old(target("t-old", "late")),
    target("t", "late"),
    ride("r", before(3), { km: 1, entry: "late" }),
    symptom("s", before(3), "late"),
    linkTo("study", "link", "inside", "learn"),
    ...job("own", { rounds: [["Passed", before(1)]] }),
    linkTo("prep", "prep", "prepares", "round-own-0"),
  ];
  const others: Rec[] = [
    unrelated,
    ...logsOf(unrelated, before(1), [{}]),
    ride("r-other", from, { km: 1, entry: "unrelated" }),
    ride("r-alone", from, { km: 1 }),
    linkTo("prep", "prep-late", "unrelated", "round-own-0"),
    ...job("other", { rounds: [["Passed", from]] }),
  ];
  const first = [routine, topic("learn")];
  await ann.fill({
    items,
    modes: { [from]: "Minimum", [before(1)]: "Recovery" },
    records: [...first, ...belongs, ...others],
  });
  const page = await ann.view("period", { lanes: ["agenda"], from, to: from });
  same(names(page), [
    ...["inside", "late", "early", "prepares"].map((id) => "entry/" + id),
    ...belongs.map(keyOf),
  ]);
  assert.deepEqual(page.modes, { [from]: "Minimum" });
  assert.equal(page.next, null);
  // In the order of the whole account.
  const places = (r: { id: string }[]) => r.map(({ id }) => id);
  assert.deepEqual(places(page.items), ["late", "inside", "prepares", "early"]);
  const all = (await ann.saved()).records.filter((r) =>
    page.records.some((p) => keyOf(p) === keyOf(r)),
  );
  assert.deepEqual(page.records, all);
  // No lane brings rows of another one.
  const training = await ann.view("period", {
    ...{ lanes: ["training"], from, to: from },
  });
  same(names(training), ["ride/r-other", "ride/r-alone"]);
});

test("a period brings meals with their food, logs of a day, and weeks of interviews", async (t) => {
  const { person } = await open(t);
  const ann = await person("ann");
  const on = (days: number) => ({ day: shift(from, days) });
  const plain = (id: string, days: number, note = "") =>
    make("reflection", id, { day: shift(from, days), note });
  await ann.fill({
    records: [
      porridge,
      meal("planned", [oats], on(0)),
      eaten("later", [oats], "planned", on(12)),
      meal("earlier", [oats], on(-9)),
      eaten("today", [oats], "earlier", on(1)),
      eaten("third", [oats], "earlier", on(-8)),
      old(meal("archived", [oats], on(2))),
      eaten("alone", [oats], null, on(6)),
      drinkOf("water", from),
      meal("outside", [oats], on(-1)),
      eaten("outside-food", [oats], "outside", on(7)),
      drinkOf("next", shift(from, 7)),
      ...[-1, 0, 6, 7].map((d) => sleep(shift(from, d), 400)),
      topic("learn"),
      log("l0", "learn", from),
      log("l1", "learn", before(1)),
      plain("reflection-0", 0),
      old(plain("reflection-1", 1)),
      plain("reflection-9", 9),
      ...job("reached", {
        stages: [
          ["Applied", before(30)],
          ["Interviewing", before(20)],
          ["Interviewing", shift(from, 3)],
          ["Rejected", shift(from, 4)],
        ],
      }),
      ...job("before", { stages: [["Interviewing", before(1)]] }),
      ...job("screened", { stages: [["Screening", from]] }),
    ],
  });
  await ann.fill({
    records: job("undone", { stages: [["Interviewing", from]] }).map((r) =>
      r.kind === "stage" ? old(r) : r,
    ),
  });
  const week = { from, to: shift(from, 6) };
  const food = await ann.view("period", { lanes: ["food"], ...week });
  same(names(food), [
    ...["planned", "earlier", "archived"].map((id) => "meal/" + id),
    ...["later", "today", "third", "alone"].map((id) => "food/" + id),
    "drink/water",
  ]);
  const rest = await ann.view("period", {
    ...{ lanes: ["training", "learning", "review"], ...week },
  });
  same(names(rest), [
    ...[0, 6].map((d) => "sleep/sleep-" + shift(from, d)),
    "log/l0",
    "reflection/reflection-0",
    "reflection/reflection-1",
    "posting/job-reached",
    "application/app-reached",
    "stage/stage-reached-1",
    "stage/stage-reached-2",
  ]);
});

test("an account starts with what is in use, its last weeks, and what is still open", async (t) => {
  const { person } = await open(t);
  const ann = await person("ann");
  const task = (id: string, day: string, more: Partial<Item> = {}) =>
    item(id, day, { kind: undefined, timing: undefined, time: "", ...more });
  const done = { status: "Done" } as const;
  await ann.fill({
    items: [
      task("open-old", before(400)),
      task("open-undated", ""),
      task("goal-old", before(400), { kind: "goal" }),
      item("ahead", shift(from, 300)),
      item("first", from),
      task("done-undated", "", { ...done, area: "Inbox" }),
      task("done-old", before(1), { ...done, area: "Create" }),
      task("skipped", before(1), { status: "Skipped", kind: "goal" }),
      item("block-old", before(2)),
      item("routine-old", before(500), { kind: "routine", area: "Life" }),
      item("custom-old", before(2), { kind: "custom" }),
    ],
    records: [
      topic("idle"),
      old(topic("dropped")),
      make("ftp", "ftp", { day: before(900), watts: 200, note: "" }),
      ride("ride-old", before(1), { km: 5 }),
      ride("ride-new", shift(from, 40), { km: 5 }),
      drinkOf("drink-old", before(1)),
      ...job("scheduled", {
        rounds: [
          ["Scheduled", before(200)],
          ["Passed", before(210)],
        ],
        stages: [["Applied", from]],
      }),
      ...job("closed", { rounds: [["Passed", from]] }),
      ...job("archived", { rounds: [["Scheduled", from]] }).map(old),
    ],
  });
  const start = await ann.open();
  same(namesOf(start), [
    ...["open-old", "open-undated", "goal-old", "ahead", "first"].map(
      (id) => "entry/" + id,
    ),
    ...["topic/idle", "topic/dropped", "ftp/ftp", "ride/ride-new"],
    ...["posting/job-scheduled", "application/app-scheduled"],
    "round/round-scheduled-0",
  ]);
  assert.deepEqual(start.older, {
    entry: before(500),
    areas: ["Inbox", "Health", "Create", "Life"],
    kinds: ["ride"],
  });
  assert.deepEqual([start.from, start.next], [from, null]);
  assert.equal(start.seqs.length, start.records.length);
  // A page from before this existed names no day. It would take these rows for
  // everything there is, so it gets none.
  assert.equal((await ann.send("read", {})).status, 400);
  // An empty account has nothing before anything.
  const ben = await person("ben");
  const none = await ben.open();
  assert.equal(none.data, null);
  assert.deepEqual(none.older, { entry: "", areas: [], kinds: [] });
});

test("rows that are kept come whatever their day, with what they need", async (t) => {
  const { person } = await open(t);
  const [ann, ben] = [await person("ann"), await person("ben")];
  const block = item("block", before(90));
  const plan = planOf("plan", block, "Gym", ["press"]);
  const rows = {
    items: [block, item("other", before(90)), item("ridden", before(80))],
    records: [
      ...[routine, porridge, plan],
      ...logsOf(plan, before(90), [{}]),
      meal("meal", [oats], { day: before(90) }),
      eaten("food", [oats], "meal", { day: before(89) }),
      eaten("food-2", [oats], "meal", { day: before(88) }),
      ride("ride", before(80), { km: 2, entry: "ridden" }),
      sleep(before(90), 400),
      ...job("old", {
        rounds: [["Passed", before(90)]],
        stages: [["Applied", before(99)]],
      }),
    ],
  };
  await ann.fill(rows);
  const own = ["routine/routine", "recipe/porridge"];
  same(namesOf(await ann.open()), own);
  const cases: [Kind | "entry", string, string[]][] = [
    ["entry", "other", ["entry/other"]],
    ["progress", "plan-1", ["entry/block", "plan/plan", "progress/plan-1"]],
    ["entry", "block", ["entry/block", "plan/plan", "progress/plan-1"]],
    ["food", "food", ["meal/meal", "food/food", "food/food-2"]],
    ["ride", "ride", ["entry/ridden", "ride/ride"]],
    ["sleep", "sleep-" + before(90), ["sleep/sleep-" + before(90)]],
    [
      "round",
      "round-old-0",
      ["round/round-old-0", "application/app-old", "posting/job-old"],
    ],
    [
      "stage",
      "stage-old-0",
      ["stage/stage-old-0", "application/app-old", "posting/job-old"],
    ],
    ["drink", "missing", []],
  ];
  for (const [kind, id, expected] of cases)
    same(namesOf(await ann.open([{ kind, id }])), [...own, ...expected]);
  // Naming a row of someone else finds nothing.
  for (const [kind, id] of cases)
    assert.deepEqual(namesOf(await ben.open([{ kind, id }])), []);
});

test("topics count all of their logs, and forms suggest from all of the years", async (t) => {
  const { person } = await open(t);
  const ann = await person("ann");
  const attempt = { type: "Attempt" } as const;
  const recalls = [
    log("r3", "a", before(100), { direction: "Term to cue", passed: false }),
    log("r2", "a", before(100), { direction: "Cue to term" }),
  ];
  const supplement = (
    id: string,
    days: number,
    quantity: number | null,
    unit: "g" | "mg" = "g",
    title = "Zinc",
  ) =>
    make("supplement", id, {
      ...{ day: before(days), time: "", title, quantity, unit, note: id },
    });
  await ann.fill({
    records: [
      topic("a"),
      topic("b"),
      topic("never"),
      log("r1", "a", before(120)),
      ...recalls,
      old(log("r4", "a", before(50))),
      log("a1", "a", before(50), attempt),
      log("a2", "a", before(300), attempt),
      old(log("a3", "a", before(300), attempt)),
      log("b1", "b", before(300), attempt),
      ...Array.from({ length: 10 }, (_, i) =>
        drinkOf("d" + i, before(200 + i), "", "Drink " + i),
      ),
      drinkOf("again", before(100), "same but for its note", "DRINK 9"),
      old(drinkOf("removed", before(90), "", "Removed")),
      supplement("s1", 100, null, "g"),
      supplement("s2", 99, null, "mg"),
      supplement("s3", 98, 5, "g"),
      supplement("s4", 97, 5, "mg"),
      symptom("one", before(400), "", "Left knee"),
      symptom("two", before(300), "", "Back"),
      symptom("three", before(200), "", "Left knee"),
    ],
  });
  // However often the same was logged since.
  await ann.fill({
    records: Array.from({ length: 2000 }, (_, i) =>
      drinkOf("same" + i, before(99), "note " + i, "Drink 9"),
    ),
  });
  const { topics, suggested } = await ann.open();
  assert.deepEqual(topics.a, { attempts: 2, recalls });
  assert.deepEqual(topics.b, { attempts: 1, recalls: [] });
  assert.deepEqual(topics.never ?? { attempts: 0 }, { attempts: 0 });
  const ids = (rows: Rec[]) => rows.map((r) => r.id);
  assert.deepEqual(ids(suggested.drinks), [
    "same1999",
    ...[0, 1, 2, 3, 4, 5, 6].map((i) => "d" + i),
  ]);
  assert.deepEqual(ids(suggested.supplements), ["s4", "s3", "s2"]);
  assert.deepEqual(suggested.bodyParts, ["Left knee", "Back"]);
});

test("lists go back from the latest day, with archived rows, in whole pages", async (t) => {
  const { person } = await open(t);
  const ann = await person("ann");
  const rides = Array.from({ length: maxRows + 2 }, (_, i) =>
    ride("r" + i, before(1 + Math.floor(i / 3)), { km: 1 }),
  );
  rides[4] = old(rides[4]) as Rec<"ride">;
  await ann.fill({ records: [...rides, ride("inside", from, { km: 1 })] });
  const pages = await ann.pages({ view: "list", kind: "ride", before: from });
  assert.deepEqual(
    pages.map((p) => p.records.length),
    [maxRows, 2],
  );
  // The latest day first, and in it the one that was saved last.
  const expected = rides
    .map((r, i) => ({ r, i }))
    .sort((a, b) => b.r.body.day.localeCompare(a.r.body.day) || b.i - a.i)
    .map(({ r }) => r);
  assert.deepEqual(
    pages.flatMap((p) => p.records),
    expected,
  );
  assert(pages.every((p) => p.seqs.length === p.records.length));
});

test("entries are found by text or area, the latest first, each with its plans", async (t) => {
  const { person } = await open(t);
  const ann = await person("ann");
  const done = { status: "Done", area: "Create" } as const;
  const many = Array.from({ length: 450 }, (_, i) =>
    item("m" + String(i).padStart(3, "0"), before(1 + Math.floor(i / 7)), {
      ...done,
      time: ["", "09:00", "21:30"][i % 3],
      title: "Edit 100%_done",
    }),
  );
  const undated = item("undated", "", {
    ...{ ...done, kind: undefined, timing: undefined, time: "" },
    note: "about a FILM\\reel",
  });
  const recent = item("recent", from, { ...done, title: "Film" });
  const plan = planOf("plan", many[0], "Gym", ["press"], true);
  await ann.fill({
    items: [
      ...many,
      undated,
      recent,
      item("open", before(9), { area: "Create", kind: "goal" }),
      item("elsewhere", before(9), { status: "Done" }),
    ],
    records: [routine, plan, ...logsOf(plan, before(1), [{}])],
  });
  const pages = await ann.pages({ view: "entries", area: "Create", from });
  assert(pages.length > 1);
  const place = (i: Item) => i.date + " " + i.time + " " + i.id;
  const latest = (items: Item[]) =>
    items.map(place).toSorted((a, b) => (a < b ? 1 : -1));
  assert.deepEqual(
    pages.flatMap((p) => p.items).map(place),
    latest([...many, undated]),
  );
  same(pages.flatMap((p) => p.records).map(keyOf), [
    "plan/plan",
    "progress/plan-1",
  ]);
  assert.equal(pages.at(-1)!.items.at(-1)!.id, "undated");
  const search = async (text: string) =>
    (await ann.pages({ view: "entries", text }))
      .flatMap((p) => p.items)
      .map((i) => i.id);
  assert.deepEqual(await search("film"), ["recent", "undated"]);
  assert.deepEqual(await search("m\\R"), ["undated"]);
  assert.equal((await search("100%_D")).length, many.length);
  assert.deepEqual(await search("%film"), []);
});

test("a topic, all jobs and the weeks to copy come on their own", async (t) => {
  const { person } = await open(t);
  const [ann, ben] = [await person("ann"), await person("ben")];
  const jobs = job("a", {
    rounds: [["Failed", before(300)]],
    stages: [["Applied", before(310)]],
  });
  const logs = [
    log("l1", "gap", before(200)),
    old(log("l2", "gap", before(100))),
  ];
  // A block each second week, so that twelve of them reach back half a year.
  const blocks = Array.from({ length: 14 }, (_, i) =>
    item("b" + i, before(3 + 14 * i)),
  );
  await ann.fill({
    items: [
      ...blocks,
      item("goal", before(10), { kind: "goal" }),
      item("task", before(10), { kind: undefined }),
      item("now", from),
    ],
    records: [
      ...jobs,
      topic("gap", "round-a-0"),
      ...logs,
      topic("other"),
      log("x", "other", before(3)),
    ],
  });
  const [round] = jobs.filter((r) => r.kind === "round");
  same(names(await ann.view("topic", { id: "gap" })), [
    ...logs.map(keyOf),
    ...[keyOf(round), "application/app-a", "posting/job-a"],
  ]);
  // All sessions of a plan, removed and undated ones too, and no other block.
  await ann.fill({
    items: [
      item("s-old", before(400), { area: "Learn", removed: before(1) }),
      item("s-open", "", { area: "Learn", kind: undefined, time: "" }),
    ],
    records: [
      {
        ...{ kind: "study", id: "link", parent: "other", archived: false },
        body: { entry: "s-old", material: "" },
      },
      {
        ...{ kind: "studyPlan", id: "plan", parent: null, archived: true },
        body: { title: "Plan", sessions: ["s-open", "s-old"], away: ["s-old"] },
      },
    ],
  });
  same(names(await ann.view("studyPlan", { id: "plan" })), [
    ...["entry/s-old", "entry/s-open", "study/link"],
  ]);
  assert.deepEqual(names(await ben.view("studyPlan", { id: "plan" })), []);
  assert.deepEqual((await ann.view("career", {})).records, jobs);
  assert.deepEqual(
    (await ann.view("weeks", { before: from })).weeks,
    blocks.slice(0, 12).map((b) => monday(b.date)),
  );
  assert.deepEqual(names(await ben.view("topic", { id: "gap" })), []);
  assert.deepEqual(names(await ben.view("career", {})), []);
  assert.deepEqual((await ben.view("weeks", { before: from })).weeks, []);
});

test("rows that are new for the page are refused when they exist, with all of the change", async (t) => {
  const { person } = await open(t);
  const [ann, ben] = [await person("ann"), await person("ben")];
  const row = ride("one", before(300), { km: 1 });
  const entry = item("block", before(300));
  await ann.fill({ items: [entry], records: [row] });
  const before_ = await ann.saved();
  const rev = 1;
  const track = (who: typeof ann, more: object, changes: Rec[] = [row]) =>
    who.send("track", { rev, changes, ...more });
  const ref = { kind: "ride", id: "one" };
  const second = ride("two", before(300), { km: 2 });
  const both = [second, { ...row, body: { ...row.body, km: 99 } } as Rec];
  assert.equal((await track(ann, { fresh: [ref] }, both)).status, 409);
  const save = (who: typeof ann, fresh: Ref[], items = [entry]) =>
    who.send("save", {
      ...{ rev, data: { items, modes: { [from]: "Minimum" } } },
      ...{ changes: [second], fresh },
    });
  assert.equal((await save(ann, [{ kind: "entry", id: "block" }])).status, 409);
  assert.deepEqual(await ann.saved(), before_);
  // It has to be a row of the request.
  for (const fresh of [
    [{ kind: "ride", id: "three" }],
    [{ kind: "nothing", id: "one" }],
    [{ ...ref, more: 1 }],
    [{ kind: "ride", id: "\0" }],
    "one",
    null,
  ])
    assert.equal((await track(ann, { fresh })).status, 400);
  // Someone else's row of that name does not count.
  await ben.fill({});
  assert.equal((await track(ben, { fresh: [ref] })).status, 200);
  // New rows are saved, and an empty list says nothing.
  assert.equal((await save(ann, [{ kind: "ride", id: "two" }])).status, 200);
  const next = await ann.send("track", { rev: 2, changes: [row], fresh: [] });
  assert.equal(next.status, 200);
  // Two pages add the same row at once. One lands, and the other one is told.
  const added = (km: number) =>
    ann.send("track", {
      rev: 3,
      changes: [ride("same", from, { km })],
      fresh: [{ kind: "ride", id: "same" }],
    });
  const answers = await Promise.all([1, 2, 3].map(added));
  same(
    answers.map((a) => String(a.status)),
    ["200", "409", "409"],
  );
  const won = answers.findIndex((a) => a.status === 200) + 1;
  const { records } = await ann.saved();
  const kept = records.find((r) => r.id === "same") as Rec<"ride">;
  assert.equal(kept.body.km, won);
});

test("nobody reads the history of another account, whatever they send", async (t) => {
  const { server, person } = await open(t);
  const [ann, ben] = [await person("ann"), await person("ben")];
  const { items, modes, records } = yearsOf({ years: 1, end: "2026-03-20" });
  await ann.fill({ items, modes, records });
  // An account of normal use starts with one answer.
  assert.equal((await ann.open()).next, null);
  await ben.fill({ items: [item("own", before(100), { note: "study" })] });
  const some = <K extends Kind>(kind: K) =>
    records.find((r) => r.kind === kind)!.id;
  const day = { from: "2025-06-01", to: "2025-07-01" };
  const all = ["agenda", "food", "training", "learning", "review"] as const;
  const requests: HistoryRequest[] = [
    { view: "period", lanes: [...all], ...day },
    { view: "list", kind: "sleep", before: from },
    { view: "entries", text: "study" },
    { view: "entries", area: "Learn", from },
    { view: "topic", id: some("log") },
    { view: "topic", id: records.find((r) => r.kind === "log")!.parent! },
    { view: "career" },
  ];
  const own = [];
  for (const request of requests) {
    const page = await ben.ask<Page>("history", request);
    own.push(...names(page));
    assert.equal(page.next, null);
  }
  assert.deepEqual(own, ["entry/own"]);
  const about = await ben.view("exercises", { category: "Gym" });
  assert.deepEqual(about.exercises, []);
  const one = await ben.view("exercise", {
    ...{ item: some("library"), log: some("progress") },
  });
  assert.deepEqual([one.logs, one.more], [[], false]);
  // A cursor of someone else only says where to go on in one's own rows.
  const search = { view: "entries", text: "s" } as const;
  const { next } = await ann.ask<Page>("history", search);
  assert(next);
  const stolen = await ben.ask<Page>("history", { ...search, after: next });
  assert(names(stolen).every((name) => name === "entry/own"));
  for (const path of ["read", "history", "home"])
    assert.equal((await server.call(path, requests[0])).status, 401);
});

test("anything odd in a request is refused", async (t) => {
  const { person } = await open(t);
  const ann = await person("ann");
  await ann.fill({
    items: Array.from({ length: 201 }, (_, i) => item("i" + i, before(i))),
  });
  const period = { view: "period", lanes: ["food"], from, to: from };
  const area = { view: "entries", area: "Health", from: shift(from, 1) };
  const entries = { view: "entries", text: "gym" };
  const page = await ann.ask<Page>("history", entries);
  const cursor = (...parts: unknown[]) =>
    Buffer.from(JSON.stringify(parts)).toString("base64url");
  const [signature] = JSON.parse(
    Buffer.from(page.next!, "base64url").toString(),
  ) as string[];
  await ann.fill({
    records: Array.from({ length: maxRows + 1 }, (_, i) =>
      symptom("s" + i, before(1)),
    ),
  });
  const listed = { view: "list", kind: "symptom", before: from };
  const [ofList] = JSON.parse(
    Buffer.from(
      (await ann.ask<Page>("history", listed)).next!,
      "base64url",
    ).toString(),
  ) as string[];
  const bad: object[] = [
    {},
    { view: "toString" },
    { view: ["career"] },
    { ...period, lanes: [] },
    { ...period, lanes: "food" },
    { ...period, lanes: ["food", "food"] },
    { ...period, lanes: ["constructor"] },
    { ...period, from: "2026-02-30" },
    { ...period, to: before(1) },
    { ...period, to: shift(from, 400) },
    { ...period, owner: 1 },
    { ...period, after: page.next },
    { view: "list", kind: "drink", before: from },
    { view: "list", kind: "ride" },
    { view: "entries" },
    { ...entries, text: " " },
    { ...entries, text: "x".repeat(201) },
    { ...entries, text: "\0" },
    { ...entries, text: "\ud800" },
    { ...entries, area: "Health" },
    { ...entries, after: "" },
    { ...entries, after: 1 },
    { ...entries, after: null },
    { ...entries, after: page.next + "=" },
    { ...entries, text: "gy", after: page.next },
    { ...entries, after: cursor(signature, "", "' OR 1=1") },
    { ...entries, after: cursor(signature, "", 4) },
    { ...entries, after: cursor(signature, "") },
    // A place that no number of a record can reach.
    { ...listed, after: cursor(ofList, "", before(1) + "9".repeat(19)) },
    { ...area, area: "Everywhere" },
    { ...area, from: "" },
    { view: "topic", id: "a b" },
    { view: "topic", id: 1 },
    { view: "career", id: "x" },
    { view: "weeks", before: "soon" },
    { view: "exercises", category: "" },
    { view: "exercise" },
    { view: "exercise", item: "x", until: "2026" },
    { view: "exercise", item: "x", before: null },
    { view: "exercise", item: "x", log: 5 },
    { view: "exercise", item: "x", category: "Yoga" },
  ];
  for (const body of bad)
    assert.equal(
      (await ann.send("history", body)).status,
      400,
      JSON.stringify(body),
    );
  assert.equal(
    (await ann.send("history", { ...period, to: shift(from, 399) })).status,
    200,
  );
  for (const body of [
    { from: "yesterday" },
    { from: null },
    { from, keep: "all" },
    { from, keep: [{ kind: "nothing", id: "x" }] },
    { from, keep: [{ kind: "ride", id: "x\0" }] },
    { from, keep: [{ kind: "ride", id: "x", owner: 1 }] },
    { from, keep: Array(1001).fill({ kind: "ride", id: "x" }) },
    { after: page.next },
    { from: before(1), after: page.next },
    { from, owner: 2 },
  ])
    assert.equal((await ann.send("read", body)).status, 400);
  for (const body of [
    { from: "x" },
    { action: "start", from: 5 },
    // A page from before this would take the last weeks for all of them.
    { id: 0, rev: 0, ticks: 0 },
    { weeks: null },
    { weeks: { from } },
    { weeks: { from, to: before(1) } },
    { weeks: { from, to: shift(from, 56) } },
    { weeks: { from, to: from, home: 1 } },
    { weeks: { from, to: from }, action: "start" },
    { dishes: 1 },
    { dishes: true, id: 1 },
  ])
    assert.equal((await ann.send("home", body)).status, 400);
});

test("a household starts with recent weeks, and earlier ones come when asked", async (t) => {
  const { person } = await open(t);
  const [ann, ben, eve] = [
    await person("ann"),
    await person("ben"),
    await person("eve"),
  ];
  type Answer = { home: NonNullable<Account["home"]>; code: string } & {
    earlier: Pick<NonNullable<Account["home"]>, "rev" | "ticks" | "shared">;
  };
  const start = await ann.ask<Answer>("home", { action: "start", from });
  assert.equal(start.home.from, from);
  const { code } = await ann.ask<Answer>("home", { action: "invite" });
  await ben.ask("home", { action: "join", code });
  const recent = shift(monday(today()), -14);
  let { home } = await ann.ask<Answer>("home", {
    ...{ id: 0, rev: 0, ticks: 0 },
    from: recent,
  });
  assert.equal(home.from, recent);
  const share = (who: typeof ann, rev: number, changes: SharedChange[]) =>
    who.send("share", { home: home.id, rev, changes });
  const portions = { portions: { [ann.owner]: 1, [ben.owner]: 1 } };
  const meals = (days: number[]) =>
    days.map((d) => dish("d" + d, shift(from, d), [sharedOats], portions));
  const { day: _, ...each } = meals([0])[0].body;
  const template: SharedChange = {
    ...{ kind: "template", id: "t", archived: true },
    body: { title: "Old", days: 1, dishes: [{ ...each, offset: 0 }] },
  };
  const old = meals([-57, -56, -1, 0, 30]);
  assert.equal((await share(ann, home.rev, [template, ...old])).status, 200);
  const tick = (who: typeof ann, week: string, n: number) =>
    who.send("tick", {
      ...{
        home: home.id,
        id: week + "|g|oats",
        client: "page-" + who.owner,
        n,
      },
      body: { week, done: true, quantity: 5, unknown: 0 },
    });
  for (const [n, week] of [before(56), before(7), from].entries())
    assert.equal((await tick(ann, week, n + 1)).status, 200);
  const ids = (shared: { id: string }[]) => shared.map((s) => s.id);
  const now = async (who: typeof ann) =>
    (await who.ask<Answer>("home", { id: 0, rev: 0, ticks: 0, from })).home;
  home = await now(ben);
  const recentIds = ["t", "d0", "d30", from + "|g|oats"];
  assert.deepEqual(ids(home.shared), recentIds);
  const weeks = { from: before(56), to: before(1) };
  const { earlier } = await ben.ask<Answer>("home", { weeks });
  assert.deepEqual(ids(earlier.shared), [
    ...["d-56", "d-1"],
    ...[before(56), before(7)].map((w) => w + "|g|oats"),
  ]);
  assert.deepEqual([earlier.rev, earlier.ticks], [home.rev, home.ticks]);
  // Nothing changed, so there is nothing to send, whatever the first week.
  const { id, rev, ticks } = home;
  assert.deepEqual(
    await ben.ask("home", { id, rev, ticks, from: weeks.from }),
    {
      same: true,
    },
  );
  // Both change an earlier week at once. One is refused, and ticks never are.
  const answers = await Promise.all([
    share(ann, rev, meals([-2])),
    share(ben, rev, meals([-3])),
    tick(ann, before(7), 9),
    tick(ben, before(7), 1),
  ]);
  const [mine, theirs, ...taps] = answers.map((a) => a.status);
  assert.deepEqual([mine, theirs].toSorted(), [200, 409]);
  assert.deepEqual(taps, [200, 200]);
  const after = await ann.ask<Answer>("home", { weeks });
  assert.equal(after.earlier.rev, rev + 1);
  assert.equal(after.earlier.ticks, ticks + 2);
  assert(ids(after.earlier.shared).includes(mine === 200 ? "d-2" : "d-3"));
  // Someone outside gets nothing, in a household of their own or without one.
  assert.deepEqual(await eve.ask("home", { weeks }), { home: null });
  await eve.ask("home", { action: "start" });
  const alone = await eve.ask<Answer>("home", { weeks });
  assert.deepEqual(alone.earlier.shared, []);
  // The form offers each dish of all the years once, as it was the last time.
  const again = meals([-100, -90, 1]);
  again[0].body.title = "Pasta";
  again[1].body.title = "PASTA";
  again[2].body.title = "Soup";
  assert.equal((await share(ann, rev + 1, again)).status, 200);
  type Dishes = { dishes: { id: string; body: { title: string } }[] };
  const { dishes } = await ben.ask<Dishes>("home", { dishes: true });
  const titles = dishes.map((d) => d.body.title);
  assert.equal(
    new Set(titles.map((title) => title.toLowerCase())).size,
    titles.length,
  );
  assert.deepEqual(titles.slice(-2), ["PASTA", "Soup"]);
  assert.deepEqual(await eve.ask("home", { dishes: true }), { dishes: [] });
});

test("exercises over the years are counted as Health counts them", async (t) => {
  const { person } = await open(t);
  const ann = await person("ann");
  const { items, records } = yearsOf({ years: 1, end: "2026-03-20" });
  const library = (id: string, more: Partial<Bodies["library"]>) =>
    make("library", id, {
      ...{ title: "Name of " + id, instructions: "", link: "", amount: "" },
      ...{ minutes: null, ...more },
    });
  // Plans of the first versions have no category, and one says it has none.
  const blocks = [0, 1, 2].map((n) => item("x" + n, shift("2026-03-01", n)));
  const plans = blocks.map((b, n) =>
    planOf("x-plan-" + n, b, "Gym", ["swing", "carry", "swing"], n === 1),
  );
  plans[0].body.steps.forEach((s) => delete s.category);
  plans[1].body.steps[0].category = "";
  const day = (n: number) => shift("2026-03-02", n);
  const edge: Rec[] = [
    old(library("swing", { category: "Gym" })),
    library("carry", {}),
    routine,
    ...plans,
    ...logsOf(plans[0], day(0), [{ sets: lifted(9) }, {}, { sets: [] }]),
    ...logsOf(plans[1], day(0), [{}, { state: "Partial" }, {}]),
    // Two days of one block, the later one saved first.
    ...logsOf(plans[2], day(3), [{ state: "Skipped" }, {}, {}]),
    ...logsOf(plans[2], day(2), [null, null, null]),
  ];
  edge.push(old(edge.pop()!));
  await ann.fill({
    items: [...items, ...blocks],
    records: [...records, ...edge],
  });
  const saved = (await ann.saved()).records;
  const seqs = new Map(saved.map((r, i) => [keyOf(r), i]));
  for (const category of ["Gym", "Rehab"] as const) {
    const expected = exercises(saved, category);
    assert(expected.length > 4);
    const answer = await ann.view("exercises", { category });
    assert.deepEqual(
      answer.exercises,
      expected.map(({ item, title, logs, sessions }) => ({
        ...{ item, title, sessions: sessions.length },
        loaded: logs.some((l) => l.body.sets?.some((s) => s.load !== null)),
        ...{ last: logs[0], before: sessions[1]?.[0] ?? null },
      })),
    );
    for (const { item: exercise, logs } of expected) {
      const found: Rec[] = [];
      let last: string | undefined;
      for (let more = true; more;) {
        const page = await ann.view("exercise", {
          ...{ item: exercise, category, before: last },
        });
        found.push(...page.logs.map((l) => l.log));
        // Whole days, so the next answer starts below the last one.
        last = page.logs.at(-1)!.log.body.day;
        more = page.more;
        const order = page.logs.map((l) => seqs.get(keyOf(l.log))!);
        const places = page.logs.toSorted((a, b) => a.seq - b.seq);
        assert.deepEqual(
          places.map((l) => seqs.get(keyOf(l.log))),
          order.toSorted((a, b) => a - b),
        );
      }
      assert.deepEqual(found, logs);
    }
  }
  // Without a category, all of them, with what the plan says.
  const rows = history(saved).filter((h) => h.step.item === "swing");
  const all = await ann.view("exercise", { item: "swing" });
  assert.deepEqual(
    all.logs.map(({ seq: _, ...l }) => l),
    rows.map(({ log, plan, step, category }) => ({
      ...{ log, entry: plan.body.entry, title: step.title, category },
    })),
  );
  // From a day on, with one log that is far from it and was skipped.
  const skipped = plans[2].id + "-1";
  const until = await ann.view("exercise", {
    ...{ item: "swing", until: day(0), log: skipped },
  });
  assert.equal(until.logs[0].log.id, skipped);
  assert.deepEqual(
    until.logs.slice(1).map((l) => l.log),
    rows.filter((r) => r.log.body.day <= day(0)).map((r) => r.log),
  );
  assert.equal(until.more, false);
});

test("five years start small, also right after an import", async (t) => {
  const { person } = await open(t);
  const ann = await person("ann");
  // Nothing has analyzed these tables yet, so PostgreSQL knows little of them.
  // A join of all logs with all topics or plans then takes many seconds.
  await ann.fill(yearsOf({ years: 5, end: today() }));
  const quick = async (path: string, body: object) => {
    const start = performance.now();
    const answer = await (await ann.send(path, body)).text();
    const seconds = (performance.now() - start) / 1000;
    assert(seconds < 5, `${path} took ${seconds} s`);
    return answer;
  };
  const recent = shift(monday(today()), -49);
  const read = await quick("read", { from: recent });
  assert(read.length < 2_500_000, String(read.length));
  for (const category of ["Gym", "Rehab"])
    await quick("history", { view: "exercises", category });
  const lanes = ["agenda", "food", "training", "learning", "review"];
  await quick("history", {
    view: "period",
    lanes,
    from: before(400),
    to: before(345),
  });
  await quick("history", { view: "entries", text: "gym" });
  await quick("history", { view: "career" });
});

test("a removed entry leaves every list, keeps its rows and has a list of its own", async (t) => {
  const { person } = await open(t);
  const [me, other] = [await person("asha"), await person("bina")];
  const task = (id: string, date: string, more: Partial<Item> = {}): Item => ({
    ...{ id, title: "Pay " + id, area: "Life", date, time: "", note: "" },
    status: "Pending",
    ...more,
  });
  const removed = "2026-03-04";
  const block = { ...item("gym", before(30)), title: "Pay gym", removed };
  const plan = { ...planOf("plan", block, "Gym", ["Row"]), parent: null };
  const items = [
    task("old", before(400)),
    task("old-gone", before(400), { removed: "2026-03-05" }),
    task("undated-gone", "", { removed }),
    task("done-gone", before(100), { status: "Done", removed }),
    task("later-gone", shift(from, 9), { removed }),
    block,
  ];
  const records = [plan, ...logsOf(plan, before(30), [{ sets: lifted(20) }])];
  await me.fill({ items, records });
  await other.fill({ items: [task("theirs", before(3), { removed })] });

  // An old one that is still pending does not come along any more. One of the
  // days that did come does, since its ID is taken.
  const start = await me.open();
  same(namesOf(start), ["entry/old", "entry/later-gone"]);
  assert.deepEqual(start.older, {
    entry: before(400),
    areas: [],
    kinds: ["progress"],
  });
  const { weeks } = await me.view("weeks", { before: from });
  assert.deepEqual(weeks, []);
  const found = await me.pages({ view: "entries", text: "pay" });
  same(found.flatMap(names), ["entry/old"]);
  const area = await me.pages({ view: "entries", area: "Life", from });
  assert.deepEqual(area.flatMap(names), []);

  // Its own days still have it, with its plan and what was logged.
  const day = before(30);
  const [then] = await me.pages({
    ...{ view: "period", lanes: ["agenda"], from: day, to: day },
  });
  same(names(then), ["entry/gym", "plan/plan", "progress/plan-1"]);

  const list = await me.pages({ view: "entries", removed: true });
  assert.deepEqual(
    list.flatMap((p) => p.items).map((i) => i.id),
    // The latest removed first, and of one day the latest time.
    ["old-gone", "gym", "undated-gone", "later-gone", "done-gone"],
  );
  assert(list.flatMap((p) => p.items).every((i) => i.removed));
  for (const odd of [
    { removed: false },
    { removed: true, text: "pay" },
    { removed: true, owner: other.owner },
  ])
    assert.equal(
      (await me.send("history", { view: "entries", ...odd })).status,
      400,
    );

  // Restored, it is what it was before.
  const { removed: _, ...back } = block;
  await me.ask("save", {
    ...{ rev: start.rev, fresh: [], data: { items: [back], modes: {} } },
  });
  const after = await me.saved();
  assert.deepEqual(
    after.items.find((i) => i.id === "gym"),
    back,
  );
  assert.equal(after.items.length, items.length);
  assert.deepEqual(after.records, records);
});

test("an account tells of logs in old blocks that were all removed", async (t) => {
  const { person } = await open(t);
  const me = await person("asha");
  const block = { ...item("gym", before(30)), removed: from };
  const plan = { ...planOf("plan", block, "Gym", ["Row"]), parent: null };
  await me.fill({
    items: [block],
    records: [plan, ...logsOf(plan, before(30), [{ sets: lifted(20) }])],
  });
  const { older } = await me.open();
  // Screens only ask for exercises of all years when there is something older.
  assert(hasOlder(older));
  assert.equal(older.entry, "");
  const { exercises } = await me.view("exercises", { category: "Gym" });
  assert.equal(exercises.length, 1);
});

test("a pending block without a day comes with the account", async (t) => {
  const { person } = await open(t);
  const me = await person("asha");
  const undated = (id: string, more: Partial<Item> = {}): Item => ({
    ...item(id, ""),
    ...{ kind: "custom", status: "Pending", ...more },
  });
  await me.fill({
    items: [
      undated("block"),
      undated("done", { status: "Done" }),
      undated("gone", { removed: from }),
    ],
  });
  same(namesOf(await me.open()), ["entry/block"]);
  const { area } = undated("block");
  const list = await me.pages({ view: "entries", area, from });
  same(list.flatMap(names), ["entry/done"]);
});

test("the removed list goes on without gaps over many entries of one day", async (t) => {
  const { person } = await open(t);
  const me = await person("asha");
  const items = Array.from({ length: 450 }, (_, i) => ({
    ...item("gone-" + String(i).padStart(3, "0"), i % 3 ? before(i) : ""),
    removed: i < 10 ? "2026-03-03" : "2026-03-04",
  }));
  await me.fill({ items });
  const pages = await me.pages({ view: "entries", removed: true });
  assert.deepEqual(
    pages.map((p) => p.items.length),
    [200, 200, 50],
  );
  const ids = pages.flatMap((p) => p.items.map((i) => i.id));
  assert.equal(new Set(ids).size, 450);
  same(
    ids.slice(-10),
    items.slice(0, 10).map((i) => i.id),
  );
});

// What PostgreSQL did for one statement of the server, as it says itself.
type Step = {
  "Node Type": string;
  "Relation Name"?: string;
  "Actual Rows": number;
  "Actual Loops": number;
  "Rows Removed by Filter"?: number;
  Plans?: Step[];
};
async function stepsOf(
  db: Awaited<ReturnType<typeof startServer>>["db"],
  ask: (query: Query) => Promise<unknown>,
) {
  const steps: Step[] = [];
  const list = (step: Step) => {
    steps.push(step);
    step.Plans?.forEach(list);
  };
  await ask(async <Row>(sql: string, args: (string | Buffer)[] = []) => {
    const { rows } = await db.query<{ "QUERY PLAN": { Plan: Step }[] }>(
      "EXPLAIN (ANALYZE,TIMING OFF,FORMAT JSON) " + sql,
      args,
    );
    list(rows[0]["QUERY PLAN"][0].Plan);
    return (await db.query<Row>(sql, args)).rows;
  });
  return steps;
}

test("a page opens only as many notes as it can hold, however well they compress", async (t) => {
  const { server, person } = await open(t);
  const ann = await person("ann");
  const note = "n".repeat(100_000);
  const items = Array.from({ length: 60 }, (_, i) =>
    item("n" + (10 + i), from, { note, area: "Life" }),
  );
  await ann.fill({ items });
  const owner = String(ann.owner);
  const select = {
    days: daysOf(owner, ["agenda"], from, from),
    search: entryRows(owner, { text: "nnn" }),
  };
  for (const [name, selection] of Object.entries(select)) {
    const steps = await stepsOf(server.db, (query) =>
      readPage(query, selection),
    );
    // Each note that is opened is looked up on its own.
    const opened = steps
      .filter(
        (s) =>
          s["Node Type"] === "Limit" &&
          s.Plans?.some((p) => p["Relation Name"] === "entries"),
      )
      .reduce((sum, s) => sum + s["Actual Loops"] * s["Actual Rows"], 0);
    assert(opened >= 14 && opened <= 30, `${name} opened ${opened} notes`);
  }
  const pages = await ann.pages({
    ...{ view: "period", lanes: ["agenda"], from, to: from },
  });
  assert.deepEqual(
    pages.flatMap((p) => p.items),
    items,
  );
});

// The one that runs in the tests by default. With TEST_DATABASE_URL PostgreSQL
// takes another index here: 0.5 s for three years, until it has statistics.
const lite = { skip: postgresUrl ? "a plan of PGlite" : false };
test(
  "logs of an exercise are found by their plans when PostgreSQL knows only how many rows there are",
  lite,
  async (t) => {
    const { server, person } = await open(t);
    const ann = await person("ann");
    // With fewer rows PostgreSQL chooses other plans, and none is slow.
    await ann.fill(yearsOf({ years: 3, end: "2026-12-20" }));
    // Counts the rows and learns nothing else, as a restore does.
    await server.db.query("VACUUM");
    const { rows } = await server.db.query<{ n: number }>(
      "SELECT count(*)::int AS n FROM records",
    );
    for (const item of ["never-logged", "bench-press"]) {
      const steps = await stepsOf(server.db, (query) =>
        exerciseLogs(query, String(ann.owner), { item }),
      );
      const read = steps
        .filter((s) => s["Relation Name"] === "records")
        .reduce(
          (sum, s) =>
            sum +
            s["Actual Loops"] *
              (s["Actual Rows"] + (s["Rows Removed by Filter"] ?? 0)),
          0,
        );
      assert(
        read < 20 * rows[0].n,
        `${item}: ${read} of ${rows[0].n} rows read`,
      );
    }
  },
);

test("Create history waits for its screen, agenda brings the whole dated item", async (t) => {
  const { person } = await open(t);
  const ann = await person("ann"),
    ben = await person("ben");
  const { sampleContent } = await import("../../scripts/sampleContent.ts");
  const records = sampleContent((n) => shift(from, n - 365));
  const work = records.find((r) => r.kind === "session")!;
  await ann.fill({ records });
  assert.deepEqual(namesOf(await ann.open()), []);
  const family = records.filter(
    (r) => r.id === work.parent || r.parent === work.parent,
  );
  assert.deepEqual(
    (
      await ann.view("period", {
        lanes: ["agenda"],
        from: work.body.day,
        to: work.body.day,
      })
    ).records.filter((r) => r.parent === work.parent || r.id === work.parent),
    family,
  );
  assert.deepEqual(
    (await ann.open([{ kind: "session", id: work.id }])).records,
    family,
  );
  assert.deepEqual((await ann.view("create", {})).records, records);
  assert.deepEqual((await ben.view("create", {})).records, []);
});

test("one and three years of scripts have the same eight-week startup cost", async (t) => {
  const { createYears } = await import("../fixtures/years.ts");
  const { person } = await open(t);
  const starts = [];
  for (const years of [1, 3]) {
    const account = await person("creator" + years);
    const records = createYears(years, shift(from, 55));
    await account.fill({ records });
    const start = (await account.open()).records;
    const pages = await account.pages({ view: "create" });
    assert.deepEqual(
      pages.flatMap((p) => p.records),
      records,
    );
    assert.ok(Buffer.byteLength(JSON.stringify(start)) < 65_536);
    starts.push(start);
  }
  assert.equal(starts[0].length, 72);
  assert.deepEqual(starts[0], starts[1]);
});
