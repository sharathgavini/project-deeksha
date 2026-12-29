import assert from "node:assert/strict";
import { test } from "node:test";
import { startServer } from "../helpers/server.ts";

test("invites expire, work once and require admin, sessions can be revoked", async (t) => {
  const s = await startServer();
  t.after(s.stop);
  const first = await s.join("anna");
  const other = await s.join("bob");
  const issue = async (cookie: string) =>
    s.call("access", { action: "invite" }, cookie);
  assert.equal((await issue(other)).status, 403);
  const issued = await issue(first);
  assert.equal(issued.status, 200);
  const { secret } = await issued.json();
  const join = async (name: string) =>
    s.call("join", { name, password: "private-example", invite: secret });
  assert.equal((await join("carol")).status, 200);
  assert.equal((await join("doris")).status, 403);
  const expired = await (await issue(first)).json();
  await s.db.query("UPDATE access_keys SET expires=now()-interval '1 minute'");
  assert.equal(
    (
      await s.call("join", {
        name: "ellie",
        password: "private-example",
        invite: expired.secret,
      })
    ).status,
    403,
  );
  assert.equal(
    (await s.call("access", { action: "signOutAll" }, other)).status,
    200,
  );
  assert.equal((await s.call("revision", {}, other)).status, 401);
  assert.equal((await s.call("revision", {}, first)).status, 200);
});

test("MCP permissions, explicit owner approval, idempotency and revocation", async (t) => {
  const s = await startServer();
  t.after(s.stop);
  const a = await s.join("anna");
  const b = await s.join("ben");
  const access = async (body: object, cookie = a) =>
    s.call("access", body, cookie);
  const key = await access({
    action: "grant",
    scopes: ["schedule", "pending"],
  });
  assert.equal(key.status, 200);
  const { secret, keys } = await key.json();
  const tool = async (name: string, args = {}) =>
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
  assert.equal((await tool("jobs")).status, 403);
  const entry = {
    id: "x",
    title: "Run",
    area: "Planner",
    kind: "block",
    timing: { minutes: 30 },
    time: "06:00",
    date: "2026-03-18",
    note: "Private",
    status: "Pending",
  };
  for (const cookie of [a, b])
    assert.equal(
      (
        await s.call(
          "save",
          { rev: 0, data: { items: [entry], modes: {} } },
          cookie,
        )
      ).status,
      200,
    );
  assert.ok(!(await (await tool("pending")).text()).includes("Private"));
  const args = {
    entry: "x",
    day: "2026-03-19",
    time: "07:00",
    rev: 1,
    key: "once",
  };
  assert.equal((await tool("schedule", args)).status, 200);
  assert.equal((await tool("schedule", args)).status, 200);
  assert.equal(
    (await tool("schedule", { ...args, time: "08:00" })).status,
    409,
  );
  assert.equal((await s.read(a)).rev, 1);
  const { requests } = await (await access({ action: "list" })).json();
  assert.equal(requests.length, 1);
  const confirm = { action: "approve", id: requests[0].id };
  assert.equal((await access(confirm, b)).status, 409);
  assert.equal((await access(confirm)).status, 200);
  assert.equal((await access(confirm)).status, 409);
  assert.equal((await s.read(a)).data?.items[0].time, "07:00");
  assert.equal((await s.read(b)).data?.items[0].time, "06:00");
  const other = { ...args, key: "another", rev: 2 };
  assert.equal((await tool("schedule", other)).status, 200);
  await s.db.query("UPDATE users SET rev=rev+1 WHERE name='anna'");
  const stale = await (await access({ action: "list" })).json();
  assert.equal(
    (await access({ action: "approve", id: stale.requests[0].id })).status,
    409,
  );
  assert.equal(
    (await access({ action: "reject", id: stale.requests[0].id })).status,
    200,
  );
  assert.equal(
    (await access({ action: "revoke", id: keys[0].id }, b)).status,
    404,
  );
  assert.equal((await tool("pending")).status, 200);
  assert.equal(
    (await access({ action: "revoke", id: keys[0].id })).status,
    200,
  );
  assert.equal((await tool("pending")).status, 401);
});
