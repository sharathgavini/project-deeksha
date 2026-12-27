import assert from "node:assert/strict";
import { test } from "node:test";
import type { Account } from "../../src/contracts/api.ts";
import type { Shared } from "../../src/contracts/household.ts";
import type { Item } from "../../src/contracts/plan.ts";
import type { Rec } from "../../src/contracts/records.ts";
import {
  afterLook,
  afterRead,
  afterShare,
  changesIn,
  entriesClash,
  readSettled,
  recordsClash,
  sharedClash,
  withItems,
  withRecords,
} from "../../web/app/accountState.ts";

const item = (id: string, title = id): Item => ({
  id,
  title,
  area: "Planner",
  date: "2026-12-23",
  time: "",
  status: "Pending",
  note: "",
});
const topic = (id: string, archived = false) =>
  ({ kind: "topic", id, parent: null, archived, body: {} }) as unknown as Rec;
const dish = (id: string, title: string) =>
  ({ kind: "dish", id, archived: false, body: { title } }) as Shared<"dish">;
const account = (
  rev: number,
  home: { id?: number; rev: number; ticks: number; shared?: Shared[] } | null,
): Account => ({
  id: 1,
  name: "a",
  rev,
  data: { items: [item("rev-" + rev)], modes: {} },
  records: [],
  seqs: [],
  from: "2026-11-02",
  next: null,
  older: { entry: "", areas: [], kinds: [] },
  topics: {},
  suggested: { drinks: [], supplements: [], bodyParts: [] },
  media: [],
  home: home && {
    id: 7,
    me: 1,
    inviting: false,
    members: [],
    from: "2026-12-07",
    shared: [],
    ...home,
  },
  model: false,
  demo: true,
});

test("a slow full read never hides a newer save or a newer household", () => {
  const now = account(5, { rev: 3, ticks: 9 });
  // Read before the save that made revision 5.
  const stale = account(4, { rev: 3, ticks: 10 });
  const merged = afterRead(now, stale);
  assert.equal(merged.rev, 5);
  assert.equal(merged.data!.items[0].id, "rev-5");
  assert.equal(merged.home!.ticks, 10);
  // The other way round, a newer account with an older household.
  const mixed = afterRead(now, account(6, { rev: 2, ticks: 9 }));
  assert.deepEqual([mixed.rev, mixed.home!.rev], [6, 3]);
  // Another household or another person is always taken as it is.
  assert.equal(
    afterRead(now, account(5, { id: 8, rev: 0, ticks: 0 })).home!.id,
    8,
  );
  assert.equal(afterRead(now, account(5, null)).home, null);
  assert.equal(afterRead(now, { ...stale, id: 2 }).rev, 4);
  assert.equal(afterRead(null, stale), stale);
});

test("an answer about the household gives way to a newer one", () => {
  const now = account(1, { rev: 4, ticks: 2 });
  const look = (rev: number, ticks: number) => ({
    home: account(1, { rev, ticks }).home,
  });
  assert.equal(afterLook(now, { id: 7, rev: 4 }, { same: true }), now);
  assert.equal(afterLook(now, { id: 7, rev: 4 }, look(5, 2)).home!.rev, 5);
  // Asked before a save that has landed since, or with fewer ticks.
  assert.equal(afterLook(now, { id: 7, rev: 3 }, look(3, 9)), now);
  assert.equal(afterLook(now, { id: 7, rev: 4 }, look(4, 1)), now);
  // Asked in a household that this person has left for another one.
  assert.equal(afterLook(now, { id: 8, rev: 4 }, look(4, 9)), now);
  // The household is gone.
  assert.equal(afterLook(now, { id: 7, rev: 4 }, { home: null }).home, null);

  const saved = afterShare(now, 7, [dish("a", "Dal")], { rev: 5 });
  assert.deepEqual([saved.home!.rev, saved.home!.shared.length], [5, 1]);
  assert.equal(afterShare(now, 7, [dish("a", "Dal")], { rev: 4 }), now);
  assert.equal(afterShare(now, 8, [dish("a", "Dal")], { rev: 5 }), now);
});

test("a full read is asked for again when something changed meanwhile", async () => {
  let changes = 0;
  let reads = 0;
  const read = (changesDuring: number[]) => async () => {
    changes += changesDuring[reads] ?? 0;
    return account(++reads, null);
  };
  // Leaving a household while the first read was on its way.
  const count = () => changes;
  assert.equal((await readSettled(read([1, 0]), count)).rev, 2);
  reads = 0;
  assert.equal((await readSettled(read([0]), count)).rev, 1);
  // It does not go on for ever on a busy evening.
  reads = 0;
  assert.equal((await readSettled(read([1, 1, 1, 1]), count)).rev, 3);
});

test("a save sends only what differs and keeps the order on screen", () => {
  const [a, b] = [item("a"), item("b")];
  const before = { items: [a, b], modes: { "2026-12-23": "Normal" as const } };
  const edited = item("a", "New title");
  const next = {
    items: [edited, b, item("c")],
    modes: {
      "2026-12-23": "Normal" as const,
      "2026-12-24": "Minimum" as const,
    },
  };
  assert.deepEqual(changesIn(before, next), {
    items: [edited, item("c")],
    modes: { "2026-12-24": "Minimum" },
  });
  assert.deepEqual(
    withItems([a, b], [item("c"), edited]).map((i) => i.title),
    ["New title", "b", "c"],
  );
  const changed = withRecords(
    [topic("1"), topic("2")],
    [topic("3"), topic("1", true)],
  );
  assert.deepEqual(
    changed.map((r) => [r.id, r.archived]),
    [
      ["1", true],
      ["2", false],
      ["3", false],
    ],
  );
});

test("a conflict tells the same thing changed from something else changed", () => {
  const [a, b] = [item("a"), item("b")];
  const before = { items: [a, b], modes: {} };
  const next = { items: [item("a", "Mine"), b], modes: {} };
  const latest = (items: Item[]) => ({ items, modes: {} });
  const theirs = latest([item("a", "Theirs"), b]);
  assert(entriesClash(before, next, undefined, theirs));
  assert(!entriesClash(before, next, undefined, latest([a, item("b", "x")])));
  assert(recordsClash([topic("1")], [topic("1")], [topic("1", true)]));
  assert(!recordsClash([topic("1")], [topic("1")], [topic("1"), topic("2")]));

  // The form was opened on "Dal", and a refresh has since brought "Rajma" in.
  const opened = [dish("a", "Dal")];
  const { home } = account(1, {
    rev: 2,
    ticks: 0,
    shared: [dish("a", "Rajma")],
  });
  const change = [dish("a", "Dal tadka")];
  assert(sharedClash(change, opened, home, home));
  assert(!sharedClash(change, undefined, home, home));
});
