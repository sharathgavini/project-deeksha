import assert from "node:assert/strict";
import { test } from "node:test";
import {
  accountsIn,
  learnChanges,
  learnRemoval,
  type State,
} from "../../scripts/fill.ts";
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
  assert.deepEqual(accountsIn({ note: "a" }), []);
});
