import assert from "node:assert/strict";
import { test } from "node:test";
import {
  accountsIn,
  blockChanges,
  blockRemoval,
  contentChanges,
  contentRemoval,
  learnChanges,
  learnRemoval,
  type State,
} from "../../scripts/fill.ts";
import { contentStages } from "../../src/contracts/create.ts";
import { validChanges, type Rec } from "../../src/contracts/records.ts";
import { routine } from "../../web/features/planner/schedule.ts";
import { shift } from "../../web/shared/dates.ts";

const today = "2026-03-18";
const days = Array.from({ length: 20 }, (_, n) => shift(today, n - 2));
const after = (state: State, changes: Rec[]): State => ({
  ...state,
  records: [
    ...new Map(
      [...state.records, ...changes].map((r) => [r.kind + r.id, r]),
    ).values(),
  ],
});

test("the agreed lessons go into the coming Study blocks, once", () => {
  const start: State = {
    items: days.flatMap((d) => routine(d, "Normal")),
    records: [],
  };
  const changes = learnChanges(start, today);
  assert(validChanges(changes));
  const topics = changes.filter((c) => c.kind === "topic");
  const links = changes.filter((c) => c.kind === "study");
  assert.equal(topics.length, 40);
  assert.equal(links.length, 14);
  // In the order of the plan, and nothing is started.
  assert.deepEqual(
    links.map((l) => l.parent),
    topics.slice(0, 14).map((t) => t.id),
  );
  assert(topics.every((t) => !t.body.learned && t.body.confidence === null));
  assert(!changes.some((c) => c.kind === "log"));

  const filled = after(start, changes);
  assert.deepEqual(learnChanges(filled, today), []);
  const emptied = after(filled, learnRemoval(filled));
  assert(emptied.records.every((r) => r.archived));
  const again = after(emptied, learnChanges(emptied, today));
  assert.deepEqual(again, filled);
  // A lesson that was started stays.
  const started = filled.records.map((r) =>
    r.kind === "topic" && r.id === "systems-os1"
      ? { ...r, body: { ...r.body, learned: today } }
      : r,
  );
  const left = learnRemoval({ ...filled, records: started });
  assert(!left.some((r) => r.id === "systems-os1"));
});

test("accounts are found in the list of synthetic ones only", () => {
  const login = { name: "a", password: "p" };
  assert.deepEqual(accountsIn({ accounts: [login] }), [login]);
  assert.deepEqual(accountsIn([{ username: "a", password: "p" }]), [login]);
  // Names as keys, which is how the NAS keeps them.
  assert.deepEqual(accountsIn({ a: "p" }), [login]);
  assert.deepEqual(accountsIn({ note: 1 }), []);
});

test("days without a Study block get the Work template of the account", () => {
  const slot = { area: "Learn", minutes: 45, enabled: true };
  const Work = [{ key: "3", title: "Study", time: "18:00", ...slot }];
  const kept = routine(today, "Normal");
  const state: State = { items: kept, records: [], templates: { Work } };
  const added = blockChanges(state, today, 14);
  assert.equal(added.length, 13);
  assert(added.every((i) => i.time === "18:00" && i.date > today));
  const filled = { ...state, items: [...kept, ...added] };
  assert.equal(
    learnChanges(filled, today).filter((r) => r.kind === "study").length,
    14,
  );
  assert.deepEqual(blockChanges(filled, today, 14), []);
  const out = blockRemoval(filled, today);
  assert.equal(out.length, 13);
  assert(out.every((i) => i.removed === today));
  const emptied = { ...state, items: [...kept, ...out] };
  assert.deepEqual(blockChanges(emptied, today, 14), added);
});

test("the invented content is valid, shows every state, and is added once", () => {
  const start: State = { items: [], records: [] };
  const changes = contentChanges(start, today);
  assert(validChanges(changes));
  const items = changes.filter((r) => r.kind === "content");
  assert.equal(items.length, 12);
  assert.deepEqual(
    [...new Set(items.map((r) => r.body.stage))].sort(),
    [...contentStages].sort(),
  );
  const filled = after(start, changes);
  assert.deepEqual(contentChanges(filled, today), []);
  assert.deepEqual(contentChanges(filled, shift(today, 3)), []);
  const emptied = after(filled, contentRemoval(filled));
  assert(emptied.records.every((r) => r.archived));
  assert.deepEqual(after(emptied, contentChanges(emptied, today)), filled);
});
