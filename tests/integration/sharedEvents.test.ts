import { test } from "node:test";
import assert from "node:assert/strict";
import { startServer } from "../helpers/server.ts";

test("shared household events appear for both partners, stay hidden from outsiders, and sync from MCP drafts", async (t) => {
  const s = await startServer();
  t.after(s.stop);
  const alice = await s.join("alicehome");
  const bob = await s.join("bobhome");
  const eve = await s.join("eveoutsider");

  // Alice starts a household and invites Bob
  const started = await (
    await s.call("home", { action: "start", from: "2026-12-28" }, alice)
  ).json();
  const { code } = await (
    await s.call("home", { action: "invite", from: "2026-12-28" }, alice)
  ).json();
  const joined = await (
    await s.call("home", { action: "join", code, from: "2026-12-28" }, bob)
  ).json();
  assert.equal(joined.home.id, started.home.id);

  // Manual shared event visible to Bob, invisible to Eve
  const shareRes = await s.call(
    "share",
    {
      home: started.home.id,
      rev: joined.home.rev,
      changes: [
        {
          kind: "event",
          id: "shared-gym-1",
          archived: false,
          body: {
            day: "2026-12-30",
            time: "09:00",
            minutes: 90,
            title: "Gym with wife",
            area: "Health",
            note: "Leg day",
          },
        },
      ],
    },
    alice,
  );
  assert.equal(shareRes.status, 200);

  const bobHome = await (
    await s.call("home", { from: "2026-12-28" }, bob)
  ).json();
  assert.equal(
    bobHome.home.shared.filter((r: { kind: string }) => r.kind === "event")
      .length,
    1,
  );
  const eveHome = await (
    await s.call("home", { from: "2026-12-28" }, eve)
  ).json();
  assert.equal(eveHome.home, null);

  // MCP draft: "Gym with wife", meal, and shared:true are shared; private block is not
  const { secret } = await (
    await s.call("access", { action: "grant", scopes: ["planning"] }, alice)
  ).json();
  const callMcp = async (name: string, args: unknown) => {
    const r = await fetch(s.origin + "/mcp", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: "Bearer " + secret,
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: { name, arguments: args },
      }),
    });
    assert.equal(r.status, 200);
    return JSON.parse((await r.json()).result.content[0].text);
  };
  const ctx = await callMcp("get_planning_context", { start: "2026-12-28" });
  const draft = await callMcp("preview_weekly_plan", {
    start: "2026-12-28",
    rev: ctx.rev,
    key: "shared-mix-1",
    summary: "Shared and private mix",
    blocks: [
      {
        day: "2026-12-30",
        area: "Health",
        title: "Gym with wife",
        time: "09:00",
        minutes: 90,
      },
      {
        day: "2026-12-30",
        area: "Health",
        title: "Chicken fried rice",
        time: "12:30",
        minutes: 30,
        meal: {
          slot: "Lunch",
          portions: 1,
          dish: {
            servings: 1,
            steps: "Stir fry",
            items: [{ name: "Rice", unit: "serving", quantity: 1 }],
          },
        },
      },
      {
        day: "2026-12-30",
        area: "Life",
        title: "Grocery run",
        time: "17:00",
        minutes: 45,
        shared: true,
      },
      {
        day: "2026-12-30",
        area: "Learn",
        title: "Private study",
        time: "20:00",
        minutes: 30,
      },
    ],
  });

  const approveRes = await s.call(
    "access",
    { action: "approveWeek", id: draft.id },
    alice,
  );
  assert.equal(approveRes.status, 200);

  const bobAfter = await (
    await s.call("home", { from: "2026-12-28" }, bob)
  ).json();
  const titles = bobAfter.home.shared
    .filter(
      (r: { kind: string; archived: boolean }) =>
        r.kind === "event" && !r.archived,
    )
    .map((r: { body: { title: string } }) => r.body.title)
    .sort();
  assert.deepEqual(titles, [
    "Chicken fried rice",
    "Grocery run",
    "Gym with wife",
    "Gym with wife",
  ]);
  assert.ok(!titles.includes("Private study"));

  // Undo archives the draft's shared events while leaving the manual one intact
  const undoRes = await s.call(
    "access",
    { action: "undoWeek", id: draft.id },
    alice,
  );
  assert.equal(undoRes.status, 200);
  const bobUndone = await (
    await s.call("home", { from: "2026-12-28" }, bob)
  ).json();
  const remaining = bobUndone.home.shared
    .filter(
      (r: { kind: string; archived: boolean }) =>
        r.kind === "event" && !r.archived,
    )
    .map((r: { body: { title: string } }) => r.body.title);
  assert.deepEqual(remaining, ["Gym with wife"]);
});
