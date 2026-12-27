import assert from "node:assert/strict";
import { test } from "node:test";
import { logDay, logOf } from "../../web/features/agenda/steps.ts";
import { logsOf, planOf, session } from "../fixtures/replaced.ts";

test("a step belongs to its logged day, else its block, never to the future", () => {
  const today = "2026-12-23";
  const on = (day: string | undefined, block: string) =>
    logDay(day === undefined ? undefined : { day }, block, today);
  assert.equal(on("2026-12-01", "2026-12-14"), "2026-12-01");
  assert.equal(on("2026-12-01", "2026-12-30"), "2026-12-01");
  assert.equal(on(undefined, "2026-12-14"), "2026-12-14");
  assert.equal(on(undefined, today), today);
  assert.equal(on(undefined, "2026-12-24"), today);
  // A block without a date.
  assert.equal(on(undefined, ""), today);
});

test("an archived log is not the log of its step", () => {
  const plan = planOf("plan", session("a", "2026-12-14"), "Gym", ["Press"]);
  const [log] = logsOf(plan, "2026-12-14", [{}]);
  assert.equal(logOf([plan, log], plan, "1"), log);
  assert.equal(logOf([plan, { ...log, archived: true }], plan, "1"), undefined);
});
