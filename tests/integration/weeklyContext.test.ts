import { test } from "node:test";
import assert from "node:assert/strict";
import { createDatabase, fill, queryOf } from "../helpers/database.ts";
import { context } from "../../src/planning/weekly/context.ts";

test("weekly read tools are scoped by owner, week and active state with no notes", async (t) => {
  const db = await createDatabase();
  t.after(() => db.close());
  const start = "2026-12-28",
    last = "2027-01-03";
  for (const owner of [1, 2]) {
    const title = owner === 1 ? "my work" : "hidden";
    await fill(db, owner, {
      items: [start, last, "2027-01-04"].map((date, i) => ({
        id: String(i),
        area: "Planner",
        title: date === "2027-01-04" ? "hidden" : title,
        date,
        time: "12:00",
        note: "hidden",
        status: "Done",
      })),
      modes: { [last]: "Recovery" },
      records: [
        {
          kind: "topic",
          id: "topic",
          parent: null,
          archived: false,
          body: {
            title,
            subject: "Tech",
            minutes: 15,
            confidence: null,
            learned: "",
            cue: "hidden",
            notebook: "",
            link: "",
            mistakes: "",
            exercise: "",
            answer: "",
          },
        },
        ...[start, last, "2027-01-04"].map((day) => ({
          kind: "sleep" as const,
          id: day,
          archived: day === start,
          parent: null,
          body: {
            day,
            minutes: owner === 1 ? 456 : 888,
            quality: null,
            bed: "",
            wake: "",
            note: "hidden",
          },
        })),
      ],
    });
  }
  const read = (name: string) => context(queryOf(db), "1", name, start);
  const plan = await read("get_planning_context");
  assert.equal(plan.end, last);
  assert.ok(Number.isInteger(plan.rev));
  assert.match(JSON.stringify(plan), /my work/);
  assert.match(JSON.stringify(plan), /Recovery/);
  assert.match(JSON.stringify(plan), /Tech/);
  const activity = await read("get_weekly_progress");
  const recovery = await read("get_recovery_summary");
  for (const r of [plan, activity, recovery])
    assert.doesNotMatch(JSON.stringify(r), /hidden|888/);
  assert.equal((JSON.stringify(recovery).match(/456/g) ?? []).length, 1);
  assert.match(JSON.stringify(activity), /Done/);
  await fill(db, 1, {
    items: Array.from({ length: 201 }, (_, i) => ({
      id: "more-" + i,
      title: "meeting",
      area: "Planner",
      date: start,
      time: "",
      note: "",
      status: "Pending",
    })),
  });
  const busy = await read("get_planning_context");
  assert.deepEqual(busy.truncated, ["commitments"]);
  assert.ok(
    "commitments" in busy &&
      Array.isArray(busy.commitments) &&
      busy.commitments.length === 200,
  );
});
