import assert from "node:assert/strict";
import { test } from "node:test";
import { careerChecks } from "../../src/contracts/career.ts";
import type { Item } from "../../src/contracts/plan.ts";
import { nextUp } from "../../web/features/agenda/nextUp.ts";

const day = "2026-03-18";
const entry = (id: string, time: string, over: Partial<Item> = {}): Item => ({
  id,
  title: id,
  note: "",
  status: "Pending",
  date: day,
  time,
  area: "Health",
  kind: "routine",
  timing: { minutes: 60 },
  ...over,
});
const pick = (items: Item[], now: string, due?: Item, today = day) =>
  nextUp(items, due, today, now)?.id;

test("an interview that has ended is not next", () => {
  const round = entry("round-r", "09:00", { kind: undefined });
  const later = entry("later", "23:30");
  assert.equal(pick([round, later], "09:59"), "round-r");
  assert.equal(pick([round, later], "10:00"), "later");
});

test("a block stays next for an hour after its end", () => {
  const items = [entry("early", "05:30"), entry("later", "17:30")];
  assert.equal(pick(items, "07:29"), "early");
  assert.equal(pick(items, "07:30"), "later");
  assert.equal(pick([items[0]], "07:30"), undefined);
  // One that was moved is a custom block.
  const moved = { ...items[0], kind: "custom" as const };
  assert.equal(pick([moved, items[1]], "07:30"), "later");
});

test("tasks, untimed blocks and other days are not judged by the clock", () => {
  const task = entry("task", "05:00", { kind: undefined });
  assert.equal(pick([task], "20:00"), "task");
  assert.equal(pick([entry("any", "")], "20:00"), "any");
  assert.equal(pick([entry("old", "05:00")], "20:00", undefined, "x"), "old");
});

test("a round can await its result, and earlier outcomes stay valid", () => {
  const round = (outcome: string) =>
    careerChecks.round({
      title: "Screen",
      day,
      time: "09:00",
      zone: "Asia/Kolkata",
      minutes: 30,
      link: "",
      interviewer: "",
      prep: "",
      outcome,
      questions: "",
      feedback: "",
      mistakes: "",
    });
  for (const outcome of ["Scheduled", "Passed", "Awaiting result"])
    assert(round(outcome), outcome);
  assert(!round("Unknown"));
});
