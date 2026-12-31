import assert from "node:assert/strict";
import { test } from "node:test";
import { source } from "../fixtures/weeklySources.ts";
import { startServer } from "../helpers/server.ts";

test("one approved week links exercise and learning snapshots, recipes, rides and content", async (t) => {
  const s = await startServer();
  t.after(s.stop);
  const account = await s.join("owner");
  const access = (body: object) => s.call("access", body, account);
  assert.equal(
    (await s.call("track", { rev: 0, changes: source }, account)).status,
    200,
  );
  const { secret } = await (
    await access({ action: "grant", scopes: ["planning"] })
  ).json();
  const start = "2030-01-07";
  const at = (time: string, title: string, area = "Health") => ({
    day: start,
    title,
    area,
    time,
    minutes: 30,
  });
  const blocks = [
    {
      ...at("07:00", "Push"),
      gym: [{ name: "Chest press", sets: 3, reps: 12 }],
    },
    {
      ...at("08:00", "Oats"),
      meal: { recipe: "c", slot: "Breakfast", portions: 1 },
    },
    { ...at("09:00", "Prescribed"), rehab: "b" },
    {
      ...at("10:00", "Study", "Learn"),
      study: {
        subject: "Node",
        cue: "Event loop?",
        material: "Implement a queue",
      },
    },
    { ...at("12:00", "Cycling"), ride: { km: 20 } },
    { ...at("14:00", "Shoot", "Create"), create: { type: "Shoot" } },
  ];
  const r = await fetch(s.origin + "/mcp", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: "Bearer " + secret,
    },
    body: JSON.stringify({
      id: 1,
      jsonrpc: "2.0",
      method: "tools/call",
      params: {
        name: "preview_weekly_plan",
        arguments: {
          start,
          summary: "One plan",
          rev: 1,
          key: "mixed-week",
          blocks,
        },
      },
    }),
  });
  assert.equal(r.status, 200);
  const { id } = JSON.parse((await r.json()).result.content[0].text);
  const rows = async () =>
    (
      await s.db.query<{
        kind: string;
        id: string;
        parent: string;
        body: Record<string, unknown>;
      }>("SELECT kind,id,parent,body FROM records WHERE NOT archived")
    ).rows;
  assert.equal((await rows()).length, source.length);
  assert.equal((await access({ action: "approveWeek", id })).status, 200);
  const saved = await rows();
  const entries = (
    await s.db.query<{ id: string }>(
      "SELECT id FROM entries WHERE removed IS NULL",
    )
  ).rows;
  assert.equal(entries.length, 4);
  assert.equal(saved.filter((r) => r.kind === "library").length, 2);
  for (const row of saved.filter((r) =>
    ["plan", "study", "rideTarget"].includes(r.kind),
  ))
    assert(entries.some((e) => e.id === row.body.entry));
  const study = saved.find((r) => r.kind === "study")!;
  assert.equal(study.parent, saved.find((r) => r.kind === "topic")!.id);
  assert.deepEqual(saved.find((r) => r.kind === "studyPlan")!.body.sessions, [
    study.body.entry,
  ]);
  assert.equal(saved.find((r) => r.kind === "meal")!.parent, "c");
  assert.equal(saved.find((r) => r.kind === "meal")!.body.slot, "Breakfast");
  assert.equal(
    saved.find((r) => r.kind === "session")!.parent,
    saved.find((r) => r.kind === "content")!.id,
  );
  assert.equal(
    saved.find((r) => r.kind === "plan" && r.parent === "b")!.body.category,
    "Rehab",
  );
  assert.equal(
    saved.find((r) => r.kind === "plan" && !r.parent)!.body.category,
    "Gym",
  );
  assert.equal((await access({ action: "undoWeek", id })).status, 200);
  assert.equal((await rows()).length, source.length);
});
