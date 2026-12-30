import assert from "node:assert/strict";
import { test } from "node:test";
import { validMutation, type Item } from "../../src/contracts/plan.ts";
import { validChanges, type Rec } from "../../src/contracts/records.ts";
import {
  archivePlan,
  draftOf,
  restorePlan,
  reviewsOf,
  sessionChanges,
  stateOf,
  unscheduled,
} from "../../web/features/learn/sessions.ts";
import { countLogs } from "../../web/features/learn/schedule.ts";
import { block } from "../fixtures/plan.ts";

const topic = (id: string, learned = ""): Rec<"topic"> => ({
  ...{ kind: "topic", id, parent: null, archived: false },
  body: {
    ...{ subject: "Node.js", title: "Topic " + id, cue: "", learned },
    ...{ minutes: 40, confidence: null, notebook: "", link: "" },
    mistakes: "",
  },
});
const recall = (day: string, passed: boolean): Rec<"log"> => ({
  ...{ kind: "log", id: "log-" + day, parent: "a", archived: false },
  body: {
    ...{ type: "Recall", day, passed, independent: true, minutes: null },
    ...{ direction: "Cue to term", note: "" },
  },
});
const valid = (item: Item, changes: Rec[]) => {
  assert(validMutation({ rev: 0, data: { items: [item], modes: {} } }));
  assert(!changes.length || validChanges(changes));
};

test("a session is an entry with one link, whatever is changed later", () => {
  const records: Rec[] = [topic("a"), topic("b")];
  const first = sessionChanges(records, {
    ...draftOf(records, undefined, topic("a")),
    ...{ date: "2026-03-31", objective: "Why" },
  });
  valid(first.item, first.changes);
  assert.equal(first.item.title, "Study: Topic a");
  assert.equal(first.item.kind, undefined);
  assert.equal(first.item.timing?.minutes, 40);

  // Another month and a time make it a block. The link stays the same one.
  const now = [...records, ...first.changes];
  const moved = sessionChanges(
    now,
    { ...draftOf(now, first.item), date: "2026-04-01", time: "17:30" },
    { ...first.item, status: "Done" },
  );
  valid(moved.item, moved.changes);
  assert.deepEqual(
    [moved.item.id, moved.item.kind, moved.item.status, moved.item.note],
    [first.item.id, "block", "Done", "Why"],
  );
  assert.deepEqual(moved.changes, first.changes);

  // Another topic and back leaves one link in use and makes no second one.
  const other = sessionChanges(
    now,
    { ...draftOf(now, moved.item), topic: "b" },
    moved.item,
  );
  assert.equal(other.item.title, "Study: Topic b");
  assert.deepEqual(
    other.changes.map((r) => [r.parent, r.archived]),
    [
      ["a", true],
      ["b", false],
    ],
  );
  const both = [...records, ...other.changes];
  const back = sessionChanges(
    both,
    { ...draftOf(both, other.item), topic: "a" },
    other.item,
  );
  assert.deepEqual(
    new Set(back.changes.map((r) => r.id)),
    new Set(other.changes.map((r) => r.id)),
  );
  const open = unscheduled(moved.item);
  valid(open, []);
  assert.deepEqual([open.date, open.time, open.kind], ["", "", undefined]);
});

test("a usual study block that moves becomes an exception with its own title", () => {
  const usual = block("2026-03-18-3", "Study · 90 min", "2026-03-18", "17:30", {
    ...{ kind: "routine", area: "Learn", timing: { minutes: 90 } },
  });
  const same = sessionChanges([], draftOf([], usual), usual);
  assert.deepEqual(same, { item: usual, changes: [] });
  const { item } = sessionChanges(
    [],
    { ...draftOf([], usual), minutes: 45 },
    usual,
  );
  valid(item, []);
  assert.deepEqual([item.title, item.kind], ["Study", "custom"]);
  assert.equal(unscheduled(usual).kind, "custom");
});

test("reviews follow the existing steps, and only a due one is actionable", () => {
  const at = (logs: Rec<"log">[], today: string) =>
    reviewsOf([topic("a", "2026-03-01")], { a: countLogs(logs) }, today).map(
      (r) => r.date.slice(5) + " " + r.state,
    );
  assert.deepEqual(at([], "2026-03-01"), [
    ...["03-02 Planned", "03-04 Planned", "03-08 Planned"],
    ...["03-15 Planned", "03-31 Planned"],
  ]);
  assert.deepEqual(at([], "2026-03-02")[0], "03-02 Due");
  // Overdue ones stay on their day and are not counted twice.
  assert.deepEqual(at([], "2026-03-10"), [
    ...["03-02 Overdue", "03-15 Planned", "03-31 Planned"],
  ]);
  assert.deepEqual(at([recall("2026-03-10", false)], "2026-03-10"), [
    ...["03-11 Planned", "03-15 Planned", "03-31 Planned"],
  ]);
  // Only the next maintenance review is known until it is answered.
  assert.deepEqual(at([recall("2026-03-31", true)], "2026-04-10"), [
    "04-30 Planned",
  ]);
  assert.deepEqual(at([recall("2026-03-31", true)], "2026-05-01"), [
    "04-30 Overdue",
  ]);
  assert.deepEqual(reviewsOf([topic("a")], {}, "2026-03-10"), []);
});

test("archiving a plan and restoring it touches only its open sessions", () => {
  const items = [
    block("done", "A", "2026-03-10", "10:00", { status: "Done" }),
    block("open", "B", "2026-03-20", "10:00"),
    block("undated", "C", "", "", { kind: undefined }),
    block("gone", "D", "2026-03-21", "10:00", { removed: "2026-03-12" }),
    block("else", "E", "2026-03-20", "11:00"),
  ];
  const plan: Rec<"studyPlan"> = {
    ...{ kind: "studyPlan", id: "plan", parent: null, archived: false },
    body: {
      ...{ title: "Plan", away: [] },
      sessions: ["done", "open", "undated", "gone"],
    },
  };
  const put = archivePlan(plan, items, "2026-03-18");
  assert(validChanges([put.plan]));
  assert.deepEqual(put.plan.body.away, ["open", "undated"]);
  const after = items.map((i) => put.items.find((x) => x.id === i.id) ?? i);
  const back = restorePlan(put.plan, after);
  assert.deepEqual(back.items, [items[1], items[2]]);
  assert.deepEqual(back.plan, plan);
  assert.equal(stateOf(items[0], "2026-03-18"), "Completed");
  assert.equal(stateOf(items[4], "2026-03-21"), "Overdue");
});
