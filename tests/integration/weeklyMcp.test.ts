import { test } from "node:test";
import assert from "node:assert/strict";
import { startServer } from "../helpers/server.ts";
test("weekly MCP never writes without the signed-in owner, handles retries and rolls back together", async (t) => {
  const s = await startServer();
  t.after(s.stop);
  const a = await s.join("planowner"),
    stranger = await s.join("other");
  const access = (body: object, cookie = a) => s.call("access", body, cookie);
  const { secret, keys } = await (
    await access({ action: "grant", scopes: ["planning"] })
  ).json();
  const call = (name: string, args: object) =>
    fetch(s.origin + "/mcp", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: "Bearer " + secret,
      },
      body: JSON.stringify({
        id: 1,
        jsonrpc: "2.0",
        method: "tools/call",
        params: { name, arguments: args },
      }),
    });
  async function tool(name: string, args: object) {
    const r = await call(name, args);
    assert.equal(r.status, 200, name);
    return JSON.parse((await r.json()).result.content[0].text);
  }
  const start = "2030-01-07";
  const { rev } = await tool("get_planning_context", { start });
  const blocks = [
    {
      area: "Life",
      title: "Weekly errands",
      day: start,
      time: "09:00",
      minutes: 40,
    },
    { area: "Planner", title: "Rest", day: "2030-01-08", mode: "Recovery" },
  ];
  const plan = { start, summary: "A quiet week", rev, key: "plan-one", blocks };
  const preview = () => tool("preview_weekly_plan", plan);
  const { id } = await preview();
  assert.ok(id);
  assert.equal((await preview()).id, id);
  assert.equal(
    (await call("preview_weekly_plan", { ...plan, summary: "Changed" })).status,
    409,
  );
  assert.equal((await tool("apply_weekly_plan", { id })).status, "pending");
  assert.equal(
    (
      await call("preview_weekly_plan", {
        ...plan,
        key: "other",
        blocks: [{ ...blocks[0], day: "2030-01-14" }],
        owner: "2",
      })
    ).status,
    400,
  );
  const rows = async () =>
    (await s.db.query("SELECT title FROM entries WHERE removed IS NULL")).rows;
  assert.equal((await rows()).length, 0);
  assert.deepEqual(
    (await (await access({ action: "list" }, stranger)).json()).weeks,
    [],
  );
  const approve = { action: "approveWeek", id };
  assert.notEqual((await access(approve, stranger)).status, 200);
  assert.equal((await rows()).length, 0);
  assert.equal((await access(approve)).status, 200);
  assert.equal((await rows()).length, 2);
  assert.equal((await preview()).id, id);
  assert.notEqual((await access(approve)).status, 200);
  assert.equal((await rows()).length, 2);
  const conflict = await tool("preview_weekly_plan", {
    ...plan,
    key: "conflict",
    rev: rev + 1,
  });
  assert.ok(conflict.conflicts.length);
  assert.equal((await access({ ...approve, id: conflict.id })).status, 409);
  const next = await tool("modify_weekly_plan", {
    ...plan,
    id: conflict.id,
    rev: rev + 1,
    key: "rescheduled",
    blocks: [{ ...blocks[0], time: "15:00" }],
  });
  assert.equal((await access({ ...approve, id: conflict.id })).status, 409);
  assert.equal(
    (await tool("rollback_weekly_plan", { id, rev: rev + 1 })).status,
    "undo",
  );
  assert.equal((await rows()).length, 2);
  assert.equal((await access(approve)).status, 409);
  assert.equal((await access({ action: "approveUndo", id })).status, 200);
  assert.equal((await access({ ...approve, id: next.id })).status, 409);
  assert.equal((await rows()).length, 0);
  assert.equal((await s.db.query("select * from day_modes")).rows.length, 0);
  assert.equal(
    (await access({ action: "revoke", id: keys[0].id })).status,
    200,
  );
  assert.equal((await call("get_planning_context", { start })).status, 401);
});
