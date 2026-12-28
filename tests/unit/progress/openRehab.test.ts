import assert from "node:assert/strict";
import { test } from "node:test";
import { rehabSessions } from "../../../web/features/health/sessions.ts";
import { block } from "../../fixtures/plan.ts";
import { planOf } from "../../fixtures/replaced.ts";
import { stepLog } from "../../fixtures/strength.ts";

test("a new plan that is still to do keeps today's session open", () => {
  const today = "2026-03-18";
  const rehab = block("a", "Rehab", today, "18:00");
  const old = planOf("old", rehab, "Rehab", ["Bridge", "Plank"], true);
  const now = planOf("now", rehab, "Rehab", ["Clamshell"]);
  const logs = [
    stepLog("old", "1", today, { state: "Done" }),
    stepLog("old", "2", today, { state: "Skipped" }),
  ];
  assert.deepEqual(rehabSessions([old, now, ...logs], [rehab], today), []);
  // The day after it is due.
  assert.equal(
    rehabSessions([old, now, ...logs], [rehab], "2026-03-19").length,
    1,
  );
});
