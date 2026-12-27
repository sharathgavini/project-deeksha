import assert from "node:assert/strict";
import { test } from "node:test";
import {
  templates as names,
  validMutation,
  type Data,
  type Item,
} from "../../src/contracts/plan.ts";
import {
  loggedIn,
  removedFirst,
  startAgain,
  stopRoutine,
  unfinished,
  unscheduled,
} from "../../web/features/planner/removal.ts";
import { defaults, routine } from "../../web/features/planner/schedule.ts";
import { entryList } from "../../web/features/agenda/entryList.ts";
import {
  attachments,
  copyWeek,
  empty,
  gaps,
  held,
  resolve,
  swap,
} from "../../web/features/week/draft.ts";
import { adherence, sessionsOf } from "../../web/features/health/sessions.ts";
import { opened, afterSave } from "../../web/app/historyState.ts";
import type { Account } from "../../src/contracts/api.ts";
import { shift } from "../../web/shared/dates.ts";
import { block } from "../fixtures/plan.ts";
import { logsOf, planOf } from "../fixtures/replaced.ts";
import { ride } from "../fixtures/training.ts";

const monday = "2026-03-16";
const gone = (item: Item): Item => ({ ...item, removed: "2026-03-18" });
const data = (items: Item[], templates?: Data["templates"]): Data => ({
  items,
  modes: {},
  templates,
});

test("a removal is a real day or nothing", () => {
  const save = (removed: unknown) =>
    validMutation({
      rev: 0,
      data: {
        items: [{ ...block("a", "A", monday, "09:00"), removed }],
        modes: {},
      },
    });
  assert(save(undefined) && save(monday));
  for (const odd of ["", "2026-02-30", true, null, 1, "soon"])
    assert(!save(odd), String(odd));
});

test("a removed block keeps its place, so its template does not plan it again", () => {
  const first = routine(monday, "Normal");
  const items = first.map((i) => (i.id === monday + "-1" ? gone(i) : i));
  assert.equal(routine(monday, "Normal", items), items);
  assert.equal(routine(monday, "Minimum", first.map(gone)).length, 7);
});

test("lists and counts leave removed entries out, also when they were done", () => {
  const items = [
    block("a", "Done here", monday, "09:00", { status: "Done" }),
    gone(block("b", "Done, removed", monday, "10:00", { status: "Done" })),
    gone(block("c", "Pending, removed", monday, "11:00")),
    block("d", "Skipped", monday, "12:00", { status: "Skipped" }),
  ];
  for (const view of ["Today", "Planner", "Health"]) {
    const list = entryList(items, [], { view, date: monday, search: "" });
    assert.deepEqual(
      list.visible.map((i) => i.id),
      ["a", "d"],
    );
    assert.deepEqual([list.done, list.total], [1, 2]);
  }
  const found = entryList(items, [], {
    view: "Planner",
    date: monday,
    search: "removed",
  });
  assert.equal(found.visible.length, 0);
});

test("stopping a routine leaves the past, what was logged and other routines", () => {
  const today = shift(monday, 2);
  const days = [0, 1, 2, 3, 4].map((n) => shift(monday, n));
  let items = days.flatMap((d) => routine(d, "Normal"));
  const longRide = routine(
    shift(monday, 5),
    "Normal",
    [],
    defaults("Long ride"),
  );
  items = [...items, ...longRide].map((i): Item => {
    if (i.id === days[3] + "-0") return { ...i, kind: "custom", time: "07:00" };
    if (i.id === days[4] + "-0") return { ...i, status: "Done" };
    return i;
  });
  const id = (n: number) => days[n] + "-0";
  const stop = (from: number, records = [ride("r", days[2], 20)]) =>
    stopRoutine(
      data(items),
      records,
      items.find((i) => i.id === id(from))!,
      today,
    )!;
  // From the past: the block itself and those from today on that are untouched.
  assert.deepEqual(
    stop(0).items.map((i) => i.id),
    [id(0), id(2)],
  );
  // A ride was logged in today's block, so it stays.
  const logged = ride("r", days[2], 20);
  logged.body.entry = id(2);
  assert.deepEqual([...loggedIn([logged])], [id(2)]);
  assert.deepEqual(
    stop(0, [logged]).items.map((i) => i.id),
    [id(0)],
  );
  // The templates stop planning Cycling, but not the long ride of that slot.
  const { templates } = stop(0);
  const cycling = names.filter((n) =>
    defaults(n).some(
      (s) => s.key === "0" && s.enabled && s.title === "Cycling",
    ),
  );
  assert.deepEqual(Object.keys(templates!), cycling);
  assert(!("Long ride" in templates!));
  const later = shift(monday, 9);
  assert(
    !routine(later, "Normal", [], templates!.Work).some(
      (i) => i.title === "Cycling",
    ),
  );
  assert(
    validMutation({
      rev: 0,
      data: { items: stop(0).items, modes: {}, templates },
    }),
  );
  // Undo gives the templates back, with what changed in them since.
  assert.deepEqual(startAgain(templates, stop(0))!.Work, defaults("Work"));
  const edit = (slots = defaults("Work")) =>
    slots.map((s) => (s.key === "1" ? { ...s, time: "08:15" } : s));
  assert.deepEqual(
    startAgain({ Work: edit(templates!.Work) }, stop(0))!.Work,
    edit(),
  );
  // Only a block that a template made can be stopped.
  const custom = items.find((i) => i.id === id(3))!;
  assert.equal(stopRoutine(data(items), [], custom, today), undefined);
  assert.equal(
    stopRoutine(data(items), [], block("x", "X", monday, "09:00"), today),
    undefined,
  );
});

test("study is stopped on every day, however long it was", () => {
  const items = [
    ...routine(monday, "Normal"),
    ...routine(shift(monday, 1), "Minimum"),
    ...routine(shift(monday, 2), "Recovery"),
  ];
  const study = items.find((i) => i.id === monday + "-3")!;
  assert.equal(stopRoutine(data(items), [], study, monday)!.items.length, 3);
});

test("what is unfinished is a task of an earlier day, and keeps its date", () => {
  const task = (id: string, date: string, more: Partial<Item> = {}) =>
    block(id, id, date, "", { kind: undefined, timing: undefined, ...more });
  const items = [
    task("yesterday", shift(monday, -1)),
    task("long ago", "2020-01-01"),
    task("goal", shift(monday, -3), { kind: "goal" }),
    task("today", monday),
    task("later", shift(monday, 1)),
    task("done", shift(monday, -1), { status: "Done" }),
    task("skipped", shift(monday, -1), { status: "Skipped" }),
    gone(task("removed", shift(monday, -1))),
    block("block", "block", shift(monday, -1), "09:00"),
    task("undated", ""),
    task("inbox", "", { area: "Inbox" }),
    task("planner", "", { area: "Planner" }),
    gone(task("removed undated", "")),
  ];
  const copy = structuredClone(items);
  assert.deepEqual(
    unfinished(items, monday).map((i) => i.id),
    ["yesterday", "goal", "long ago"],
  );
  assert.deepEqual(
    unscheduled(items).map((i) => i.id),
    ["undated", "planner"],
  );
  assert.deepEqual(items, copy);
});

test("Planner lists seven days and tells when the next entry is", () => {
  const items = [
    block("before", "B", shift(monday, -1), "09:00"),
    block("first", "F", monday, "09:00"),
    block("last", "L", shift(monday, 6), "09:00"),
    gone(block("removed", "R", shift(monday, 8), "09:00")),
    block("ahead", "A", shift(monday, 30), "09:00"),
  ];
  const list = entryList(items, [], {
    view: "Planner",
    date: monday,
    search: "",
    until: shift(monday, 6),
  });
  assert.deepEqual(
    list.visible.map((i) => i.id),
    ["first", "last"],
  );
  assert.equal(list.next, shift(monday, 30));
});

test("a removed block is not copied to another week, nor made again in its own", () => {
  const next = shift(monday, 7);
  const week = routine(monday, "Normal");
  const kept = week.map((i) => (i.id === monday + "-0" ? gone(i) : i));
  const copy = copyWeek(data(kept), [], empty, monday, next, monday);
  assert.equal(copy.added.length, 6);
  assert(!copy.added.some((i) => i.title === "Cycling"));
  // Removed in the week that is planned.
  const target = gone(routine(next, "Normal")[1]);
  const again = copyWeek(
    data([...week, target]),
    [],
    empty,
    monday,
    next,
    monday,
  );
  assert(!again.added.some((i) => i.id === target.id));
  assert(!again.sources[target.id]);
  assert.deepEqual(
    attachments(data([...week, target]), [], again).filter(
      (r) => "entry" in r.body && r.body.entry === target.id,
    ),
    [],
  );
  assert.deepEqual(
    gaps(next, [], [target], "Normal", defaults("Work")).missing,
    ["everything"],
  );
});

test("a swap waits when one of its blocks was removed elsewhere", () => {
  const [a, b] = [
    block("a", "A", monday, "09:00"),
    block("b", "B", shift(monday, 1), "10:00"),
  ];
  const draft = swap(data([a, b]), empty, "a", "b");
  assert.equal(resolve(data([a, b]), draft).changed.length, 2);
  const now = data([gone(a), b]);
  assert.equal(held(now, draft).length, 1);
  assert.deepEqual(resolve(now, draft).changed, []);
});

test("rehab of a removed block counts only when something was done in it", () => {
  const entry = block("b", "Rehab", monday, "20:00");
  const plan = planOf("p", entry, "Rehab", ["One", "Two"]);
  const count = (item: Item, records: Parameters<typeof adherence>[0]) =>
    adherence(records, [item], monday, monday);
  assert.equal(count(entry, [plan]).prescribed, 2);
  assert.equal(count(gone(entry), [plan]).prescribed, 0);
  assert.deepEqual(sessionsOf([plan], [gone(entry)], "Rehab"), []);
  const [done] = logsOf(plan, monday, [{}]);
  const after = count(gone(entry), [plan, done]);
  assert.deepEqual([after.prescribed, after.done], [1, 1]);
  // Restored, it is as it was.
  assert.equal(count(entry, [plan, done]).prescribed, 2);
});

test("removing an old entry leaves nothing to go back to", () => {
  const account = {
    id: 1,
    rev: 4,
    from: monday,
    data: { items: [], modes: {} },
    records: [],
    seqs: [],
    topics: {},
    older: { entry: "", areas: [], kinds: [] },
    home: null,
  } as unknown as Account;
  const old = block("old", "Old", "2025-01-01", "09:00", { status: "Done" });
  const older = (item: Item) =>
    afterSave(opened(account), { rev: 5, items: [item] }).account.older;
  assert.deepEqual(older(old).areas, ["Health"]);
  assert.deepEqual(older(gone(old)), account.older);
});

test("the latest removal is the first of the list, whatever its own day", () => {
  const on = (id: string, date: string, time: string, removed?: string) =>
    block(id, id, date, time, removed ? { removed } : {});
  const items = [
    on("early", "2030-01-01", "09:00", "2026-03-10"),
    on("kept", monday, "09:00"),
    on("noon", "2025-01-01", "12:00", "2026-03-18"),
    on("night", "2024-01-01", "22:00", "2026-03-18"),
  ];
  assert.deepEqual(
    removedFirst(items).map((i) => i.id),
    ["night", "noon", "early"],
  );
  // Without a time comes after the timed ones, as on the server.
  const untimed = ["a", "0", "z"].map((id) => on(id, monday, "", "2026-03-18"));
  assert.deepEqual(
    removedFirst([...untimed, ...items]).map((i) => i.id),
    ["night", "noon", "z", "a", "0", "early"],
  );
});
