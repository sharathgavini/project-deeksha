import assert from "node:assert/strict";
import { test } from "node:test";
import type { Account } from "../../src/contracts/api.ts";
import type { HistoryRequest, Page } from "../../src/contracts/history.ts";
import type { Shared } from "../../src/contracts/household.ts";
import type { Item } from "../../src/contracts/plan.ts";
import type { Rec } from "../../src/contracts/records.ts";
import { historyLoader } from "../../web/app/historyLoader.ts";
import {
  afterFullRead,
  afterSave,
  afterSharing,
  claimOf,
  keyOf,
  merged,
  opened,
  readPages,
  sharedClaim,
  topicAfter,
  withWeeks,
  type Held,
} from "../../web/app/historyState.ts";
import { countLogs } from "../../web/features/learn/schedule.ts";
import { home as homeWith, dish } from "../fixtures/household.ts";

const from = "2026-11-02";
const item = (id: string, date: string, more: Partial<Item> = {}): Item => ({
  id,
  title: id,
  area: "Life",
  date,
  time: "",
  status: "Done",
  note: "",
  ...more,
});
const ride = (id: string, day: string, note = ""): Rec<"ride"> => ({
  kind: "ride",
  id,
  parent: null,
  archived: false,
  body: { day, time: "", km: 10, minutes: null, power: null, entry: "", note },
});
const log = (
  id: string,
  day: string,
  type: "Recall" | "Attempt" = "Recall",
  archived = false,
): Rec<"log"> => ({
  kind: "log",
  id,
  parent: "topic",
  archived,
  body: {
    type,
    day,
    passed: true,
    independent: true,
    direction: "",
    minutes: null,
    note: "",
  },
});
const account = (
  rev: number,
  more: Partial<Account> & { items?: Item[] } = {},
): Account => {
  const { items = [], ...rest } = more;
  return {
    id: 1,
    name: "a",
    rev,
    data: { items, modes: {}, templates: {} },
    records: [],
    seqs: rest.records?.map((_, i) => 100 + i) ?? [],
    from,
    next: null,
    older: { entry: "", areas: [], kinds: [] },
    topics: {},
    suggested: { drinks: [], supplements: [], bodyParts: [] },
    media: [],
    home: null,
    model: false,
    demo: true,
    ...rest,
  };
};
const page = (rev: number, more: Partial<Page> = {}): Page => ({
  rev,
  items: [],
  modes: {},
  records: [],
  seqs: [],
  next: null,
  ...more,
});
const rides: HistoryRequest = { view: "list", kind: "ride", before: from };
const holding = (
  held: Held,
  pages: Page[],
  request: HistoryRequest = rides,
): Held => ({
  ...held,
  scopes: {
    ...held.scopes,
    [keyOf(request)]: { request, pages, failed: false },
  },
});
const ids = (rows: { id: string }[]) => rows.map((r) => r.id);
const noteOf = (held: Held, id: string) =>
  merged(held).records.find((r) => r.id === id)?.body as { note: string };

test("rows of an answer join the account in their own order, once", () => {
  const start = opened(
    account(5, {
      items: [item("b", "2026-11-03"), item("open", "2026-01-01")],
      records: [ride("new", "2026-11-03"), ride("both", "2026-11-04")],
      seqs: [40, 50],
    }),
  );
  const held = holding(start, [
    page(5, {
      items: [item("a", "2025-03-01"), item("open", "2026-01-01")],
      modes: { "2025-03-01": "Minimum" },
      records: [ride("both", "2026-11-04"), ride("old", "2025-03-01")],
      seqs: [50, 7],
    }),
  ]);
  const rows = merged(held);
  assert.deepEqual(ids(rows.items), ["a", "open", "b"]);
  assert.deepEqual(ids(rows.records), ["old", "new", "both"]);
  assert.deepEqual(rows.modes, { "2025-03-01": "Minimum" });

  // Only what was saved goes into the account. The rest leaves with its answer.
  const saved = afterSave(held, {
    rev: 6,
    records: [ride("old", "2025-03-01", "mine"), ride("fresh", "2025-02-01")],
  });
  assert.deepEqual(ids(saved.account.records), ["new", "both", "old", "fresh"]);
  assert.deepEqual(ids(merged(saved).records), ["old", "new", "both", "fresh"]);
  assert.deepEqual(ids(merged({ ...saved, scopes: {} }).items), ["open", "b"]);
  assert.deepEqual(saved.account.older.kinds, ["ride"]);
});

test("of two versions of a row the later one counts, however they arrive", () => {
  const start = opened(account(5));
  const saved = afterSave(start, {
    rev: 6,
    records: [ride("r", "2025-03-01", "mine")],
  });
  const read = (rev: number, note: string) =>
    page(rev, { records: [ride("r", "2025-03-01", note)], seqs: [7] });
  // Asked for before the save and answered after it.
  assert.equal(noteOf(holding(saved, [read(5, "before")]), "r").note, "mine");
  assert.equal(noteOf(holding(saved, [read(6, "mine")]), "r").note, "mine");
  // Changed elsewhere since.
  const later = holding(saved, [read(7, "theirs")]);
  assert.equal(noteOf(later, "r").note, "theirs");
  // The account is read again. What it says is newer than the answer.
  const again = afterFullRead(
    later,
    account(8, { records: [ride("r", "2025-03-01", "latest")] }),
  );
  assert.equal(noteOf(again, "r").note, "latest");
  // A read from before the save changes nothing.
  assert.equal(noteOf(afterFullRead(saved, account(5)), "r").note, "mine");
  // A save that was answered after a read that already had something newer.
  const late = afterSave(again, {
    rev: 7,
    records: [ride("r", "2025-03-01", "mine")],
  });
  assert.equal(noteOf(late, "r").note, "latest");
  assert.equal(late.account.rev, 8);
});

test("a save says which rows this page never saw, and how old the others are", () => {
  const held = holding(
    opened(account(5, { records: [ride("here", "2026-11-03")] })),
    [page(5, { records: [ride("seen", "2025-03-01")], seqs: [7] })],
  );
  const ref = (id: string) => ({ kind: "ride" as const, id });
  assert.deepEqual(claimOf(held, [ref("here"), ref("seen")]), { rev: 5 });
  assert.deepEqual(claimOf(held, [ref("here"), ref("other")]), {
    rev: 5,
    fresh: [ref("other")],
  });
  // Something was saved elsewhere, and the answer is not read again yet. The
  // server then compares with the time at which the row was seen.
  const newer = afterFullRead(held, account(9));
  assert.deepEqual(claimOf(newer, [ref("seen")]), { rev: 5 });
  // What was saved here itself makes nothing old.
  const own = afterSave(held, { rev: 6, items: [item("i", "2026-11-03")] });
  assert.deepEqual(claimOf(own, [ref("seen")]), { rev: 6 });
});

test("even equal revisions cannot combine two accounts during sign-in", async () => {
  await assert.rejects(
    readPages(async (after) =>
      after ? { ...account(5), id: 2 } : account(5, { next: "more" }),
    ),
    /account/i,
  );
});

test("a revision retry still belongs to the first account", async () => {
  const pages = [
    account(5, { next: "more" }),
    account(6),
    { ...account(6), id: 2 },
  ];
  await assert.rejects(
    readPages(async () => pages.shift()!),
    /account/i,
  );
});

test("an account in pages starts again when it changes between them", async () => {
  const reads: (string | undefined)[] = [];
  const revs = [1, 2, 2, 2];
  const read = async (after?: string) => {
    reads.push(after);
    const second = after === "more";
    return account(revs[reads.length - 1], {
      items: [item(second ? "b" : "a", "2026-11-03")],
      records: [ride(second ? "r2" : "r1", "2026-11-03")],
      seqs: [second ? 2 : 1],
      next: second ? null : "more",
    });
  };
  const whole = await readPages(read);
  assert.deepEqual(reads, [undefined, "more", undefined, "more"]);
  assert.deepEqual(ids(whole.data!.items), ["a", "b"]);
  assert.deepEqual(
    [ids(whole.records), whole.seqs],
    [
      ["r1", "r2"],
      [1, 2],
    ],
  );
  assert.equal(whole.next, null);
  let rev = 0;
  await assert.rejects(
    readPages(async () => account(++rev, { next: "more" })),
    /Try again/,
  );
  assert.equal(rev, 6);
});

test("the counts of a topic follow each save, with and without its logs", () => {
  const old = [log("1", "2025-01-01"), log("2", "2025-01-03")];
  const now = countLogs(old);
  assert.deepEqual([now.attempts, ids(now.recalls)], [0, ["2"]]);
  const after = (changes: Rec<"log">[], held: Rec<"log">[] = []) => {
    const { attempts, recalls } = topicAfter(now, held, changes, false);
    return [attempts, ids(recalls)];
  };
  assert.deepEqual(after([log("3", "2026-11-03")]), [0, ["3"]]);
  assert.deepEqual(after([log("3", "2025-01-03")]), [0, ["2", "3"]]);
  assert.deepEqual(after([log("3", "2025-01-02")]), [0, ["2"]]);
  assert.deepEqual(after([log("3", "2026-11-03", "Attempt")]), [1, ["2"]]);
  const attempt = log("a", "2026-11-03", "Attempt");
  assert.deepEqual(after([{ ...attempt, archived: true }], [attempt]), [
    -1,
    ["2"],
  ]);
  // The drawer of a topic holds all of them, so an earlier recall comes back.
  const archived = topicAfter(now, old, [{ ...old[1], archived: true }], true);
  assert.deepEqual(ids(archived.recalls), ["1"]);

  // The same by a save, after which the logs can go.
  const topic: HistoryRequest = { view: "topic", id: "topic" };
  const held = holding(
    opened(account(5, { topics: { topic: now } })),
    [page(5, { records: old, seqs: [1, 2] })],
    topic,
  );
  const saved = afterSave(held, {
    rev: 6,
    records: [{ ...old[1], archived: true }],
  });
  assert.deepEqual(ids(saved.account.topics.topic.recalls), ["1"]);
});

test("an earlier week of the household follows saves and later reads", () => {
  const week = "2026-10-05";
  const old = dish("old", week, []);
  const shared = [dish("now", "2026-12-23", [])];
  const held: Held = {
    ...opened(account(1, { home: homeWith(shared) })),
    weeks: { [week]: { id: 7, rev: 1, ticks: 0, shared: [old] } },
  };
  const titles = ({ account: { home }, weeks }: Held) =>
    withWeeks(home, weeks)!
      .shared.map((s) => (s as Shared<"dish">).body.title)
      .sort();
  assert.deepEqual(titles(held), ["now", "old"]);
  const renamed = { ...old, body: { ...old.body, title: "renamed" } };
  const saved = afterSharing(held, 7, [renamed], 2);
  assert.equal(saved.weeks[week].rev, 2);
  assert.deepEqual(titles(saved), ["now", "renamed"]);
  // The next look brings only the later weeks.
  const looked = {
    ...saved,
    account: { ...saved.account, home: { ...homeWith(shared), rev: 2 } },
  };
  assert.deepEqual(titles(looked), ["now", "renamed"]);
  // Another household.
  const other = { ...homeWith([]), id: 8 };
  assert.deepEqual(withWeeks(other, saved.weeks)!.shared, []);
});

// A loader whose answers are given by hand.
function byHand(start = opened(account(5))) {
  let held = start;
  let typing = false;
  const asked: {
    request: HistoryRequest;
    answer: (page: Page) => Promise<void>;
    fail: () => Promise<void>;
  }[] = [];
  const settled = () => new Promise<void>((done) => setImmediate(done));
  const loader = historyLoader({
    editing: () => typing,
    askDishes: () => Promise.reject(Error("Not asked for.")),
    ask: (request) =>
      new Promise((resolve, reject) =>
        asked.push({
          request,
          answer: (answer) => (resolve(answer), settled()),
          fail: () => (reject(Error("offline")), settled()),
        }),
      ),
    askWeek: () => Promise.reject(Error("no household")),
    held: () => held,
    change: (next) => {
      held = next(held);
    },
  });
  return {
    loader,
    asked,
    now: () => held,
    type: (is: boolean) => {
      typing = is;
    },
    set: (next: Held) => {
      held = next;
    },
  };
}
const search = (text: string): HistoryRequest => ({ view: "entries", text });

test("the same question from two places is asked once and answered for both", async () => {
  const { loader, asked, now } = byHand();
  const closes = [loader.open(rides), loader.open(rides)];
  assert.equal(asked.length, 1);
  await asked[0].answer(
    page(5, { records: [ride("r", "2025-03-01")], seqs: [1] }),
  );
  closes[0]();
  assert.equal(merged(now()).records.length, 1);
  closes[1]();
  // A look at five other things, and the first ones make room.
  for (const text of ["a", "b", "c", "d", "e"]) loader.open(search(text))();
  for (const { answer } of asked.slice(1)) await answer(page(5));
  assert.deepEqual(
    Object.keys(now().scopes),
    ["a", "b", "c", "d", "e"].map((text) => keyOf(search(text))),
  );
  assert.equal(merged(now()).records.length, 0);
});

test("a longer time is read to its end, and an unwanted answer is dropped", async () => {
  const { loader, asked, now } = byHand();
  const period: HistoryRequest = {
    view: "period",
    lanes: ["agenda"],
    from: "2025-01-06",
    to: "2025-01-12",
  };
  loader.open(period);
  await asked[0].answer(
    page(5, { items: [item("a", "2025-01-06")], next: "more" }),
  );
  // Nothing shows before it is complete.
  assert.equal(merged(now()).items.length, 0);
  assert.deepEqual(asked[1].request, { ...period, after: "more" });
  await asked[1].answer(page(5, { items: [item("b", "2025-01-07")] }));
  assert.deepEqual(ids(merged(now()).items), ["a", "b"]);

  // Typed on before the first answer, which then comes last.
  loader.open(search("old"))();
  for (const text of ["v", "w", "x", "y", "z"]) loader.open(search(text))();
  await asked[2].answer(page(5, { items: [item("late", "2025-01-01")] }));
  assert.deepEqual(ids(merged(now()).items), ["a", "b"]);
});

test("a failure waits for the person, and older rows are read again behind the screen", async () => {
  const { loader, asked, now, set } = byHand();
  loader.open(rides);
  await asked[0].fail();
  assert(now().scopes[keyOf(rides)].failed);
  loader.refresh();
  assert.equal(asked.length, 1);
  loader.retry(rides);
  assert(!now().scopes[keyOf(rides)].failed);
  const old = page(5, { records: [ride("r", "2025-03-01", "one")], seqs: [1] });
  await asked[1].answer(old);
  loader.refresh();
  assert.equal(asked.length, 2);

  // Something was saved elsewhere. The rows stay on screen until the new ones.
  set(afterFullRead(now(), account(8)));
  loader.refresh();
  assert.equal(asked.length, 3);
  assert.equal(noteOf(now(), "r").note, "one");
  await asked[2].answer(
    page(9, { records: [ride("r", "2025-03-01", "two")], seqs: [1] }),
  );
  assert.equal(noteOf(now(), "r").note, "two");
  // An answer that is newer than the account says that it has to be read.
  assert.equal(now().newest, 9);
  loader.refresh();
  assert.equal(asked.length, 3);
});

test("rows under an open form stay as they were when it opened", async () => {
  const { loader, asked, now, set, type } = byHand();
  const read = (rev: number, note: string) =>
    page(rev, { records: [ride("r", "2025-03-01", note)], seqs: [1] });
  loader.open(rides);
  await asked[0].answer(read(5, "one"));
  set(afterFullRead(now(), account(8)));
  loader.refresh();
  type(true);
  await asked[1].answer(read(8, "two"));
  assert.equal(noteOf(now(), "r").note, "one");
  // So the server finds that the form was built on something older.
  assert.deepEqual(claimOf(now(), [{ kind: "ride", id: "r" }]), { rev: 5 });
  loader.refresh();
  assert.equal(asked.length, 2);
  // What the form itself waits for still comes.
  loader.open(search("a"));
  await asked[2].answer(page(8, { items: [item("a", "2025-01-01")] }));
  assert.deepEqual(ids(merged(now()).items), ["a"]);
  type(false);
  loader.refresh();
  await asked.at(-1)!.answer(read(8, "two"));
  assert.equal(noteOf(now(), "r").note, "two");
});

test("a saved block whose interview never came asks for a full read", () => {
  const block = item("block", "2025-03-01");
  const prep: Rec<"prep"> = {
    ...{ kind: "prep", id: "prep", parent: "round", archived: false },
    body: { entry: "block" },
  };
  const held = holding(opened(account(5)), [
    page(5, { items: [block], records: [prep], seqs: [7] }),
  ]);
  const plain = afterSave(held, { rev: 6, records: [ride("r", from)] });
  assert(!plain.incomplete);
  const saved = afterSave(held, { rev: 6, items: [block] });
  assert(saved.incomplete);
  assert(!afterFullRead(saved, account(6)).incomplete);
});

test("what comes along with a saved row is as old as its answer", () => {
  const stage = (id: string): Rec<"stage"> => ({
    ...{ kind: "stage", id, parent: "app", archived: false },
    body: { stage: "Interviewing", day: "2025-03-01", note: "" },
  });
  const held = holding(opened(account(7)), [
    page(5, { records: [stage("a"), stage("b")], seqs: [7, 8] }),
  ]);
  const app = { kind: "application", id: "app" } as Rec<"application">;
  const kept = {
    ...app,
    parent: null,
    archived: false,
    body: {},
  } as typeof app;
  const saved = afterSave(held, { rev: 8, records: [kept] });
  const alone = { ...saved, scopes: {} };
  assert.deepEqual(ids(merged(alone).records), ["a", "b", "app"]);
  // Nobody has looked at them since, so the server has to compare.
  assert.deepEqual(claimOf(alone, [{ kind: "stage", id: "a" }]), { rev: 5 });
  assert.deepEqual(claimOf(alone, [{ kind: "application", id: "app" }]), {
    rev: 8,
  });
});

test("a meal of an earlier week is as old as that week", () => {
  const home = { ...homeWith([dish("now", from, [])]), rev: 6 };
  const week = (rev: number, day: string) => ({
    ...{ id: home.id, rev, ticks: 0 },
    shared: [dish("old", day, [])],
  });
  const weeks = { a: week(5, "2025-03-04"), b: week(4, "2025-03-11") };
  const claim = (...names: string[]) =>
    sharedClaim(
      home,
      weeks,
      names.map((id) => ({ kind: "dish", id })),
    );
  assert.deepEqual(
    [claim("now"), claim("new"), claim("now", "old")],
    [6, 6, 5],
  );
  // It moved from one week to the other. The later answer counts.
  const shown = withWeeks(home, { ...weeks, b: week(6, "2025-03-11") })!.shared;
  const moved = shown.find((s) => s.id === "old");
  assert(moved?.kind === "dish");
  assert.equal(moved.body.day, "2025-03-11");
});
