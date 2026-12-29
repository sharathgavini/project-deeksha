import assert from "node:assert/strict";
import { test } from "node:test";
import { safeMoves, due, lifeChecks } from "../../src/contracts/life.ts";
import { createChecks } from "../../src/contracts/create.ts";

test("components cannot form cycles, even in the past or on a single day", () => {
  const on = (day: string, parent: string) => ({ day, parent });
  const a = { id: "a", moves: [on("2026-01-01", "b"), on("2026-02-01", "")] };
  assert.ok(safeMoves([a, { id: "b", moves: [on("2026-02-01", "a")] }]));
  assert.ok(!safeMoves([a, { id: "b", moves: [on("2026-01-10", "a")] }]));
  assert.ok(!safeMoves([{ id: "c", moves: [on("2026-01-10", "c")] }]));
  assert.ok(!lifeChecks.asset({ title: "broken" }));
});
test("maintenance by date or meter, missing usage is unknown", () => {
  const rule = { next: "2027-01-01", at: 100 };
  assert.ok(due(rule, 100, "2026-01-01"));
  assert.ok(due(rule, null, "2027-01-01"));
  assert.ok(!due(rule, null, "2026-01-01"));
});
test("post metrics reject negative or fractional counts", () => {
  const b = {
    platform: "Blog",
    day: "",
    time: "",
    published: "2026-01-01",
    link: "",
    note: "",
    views: 0,
    likes: null,
    comments: 3,
    lessons: "Train",
  };
  assert.ok(createChecks.post(b));
  for (const views of [-1, 0.5]) assert.ok(!createChecks.post({ ...b, views }));
});
