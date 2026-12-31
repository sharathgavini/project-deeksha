import assert from "node:assert/strict";
import { test } from "node:test";
import { startServer, password } from "../helpers/server.ts";
import { block } from "../fixtures/plan.ts";

test("account sessions, password rotation and deletion stay with the signed-in owner", async (t) => {
  const s = await startServer();
  t.after(s.stop);
  const name = "localuser";
  const partner = await s.join("partner");
  const owner = await s.join(name);
  const access = (body: object, cookie = owner) =>
    s.call("access", body, cookie);
  const login = (p: string) => s.call("login", { name, password: p });
  const other = (await login(password)).headers
    .get("set-cookie")!
    .split(";")[0];
  const { sessions } = await (await access({ action: "list" })).json();
  assert.equal(sessions.length, 2);
  assert.equal(
    sessions.filter((x: { current: boolean }) => x.current).length,
    1,
  );
  const id = sessions.find((x: { current: boolean }) => !x.current).id;
  assert.equal(
    (await access({ action: "endSession", id }, partner)).status,
    404,
  );
  assert.equal((await access({ action: "endSession", id })).status, 200);
  assert.equal((await access({ action: "list" }, other)).status, 401);
  const second = (await login(password)).headers
    .get("set-cookie")!
    .split(";")[0];
  const next = "changed-passphrase";
  assert.equal(
    (
      await access({
        action: "changePassword",
        password: "wrong-passphrase",
        next,
      })
    ).status,
    403,
  );
  assert.equal(
    (await access({ action: "changePassword", password, next })).status,
    200,
  );
  assert.equal((await access({ action: "list" }, second)).status, 401);
  assert.equal((await login(password)).status, 401);
  assert.equal((await login(next)).status, 200);
  await s.call("home", { action: "start" }, owner);
  const { code } = await (
    await s.call("home", { action: "invite" }, owner)
  ).json();
  assert.equal(
    (await s.call("home", { action: "join", code }, partner)).status,
    200,
  );
  await access({ action: "grant", scopes: ["planning"] });
  const remove = { action: "removeAccount", password: next, confirm: "DELETE" };
  assert.equal((await access({ ...remove, confirm: "" })).status, 400);
  assert.equal((await access({ ...remove, password })).status, 403);
  assert.equal((await access(remove)).status, 200);
  assert.equal((await access({ action: "list" })).status, 401);
  assert.equal((await access({ action: "list" }, partner)).status, 200);
  assert.equal(
    (await s.db.query("SELECT * FROM users WHERE name=$1", [name])).rows.length,
    0,
  );
  assert.equal((await s.db.query("SELECT * FROM access_keys")).rows.length, 0);
  assert.equal((await s.db.query("SELECT * FROM members")).rows.length, 1);
});

test("one socket cannot cycle through names to avoid the sign-in limit", async (t) => {
  const s = await startServer();
  t.after(s.stop);
  for (let i = 0; i <= 30; i++) {
    const answer = await s.call("join", {
      name: "other" + i,
      password,
      invite: "bad",
    });
    assert.equal(answer.status, i === 30 ? 429 : 403);
  }
});

test("Planner limits reject oversized fields while existing entries can shrink or move", async (t) => {
  const s = await startServer();
  t.after(s.stop);
  const cookie = await s.join("someone");
  const item = block("original", "t".repeat(200), "2026-01-01", "08:00", {
    note: "n".repeat(20000),
  });
  const save = (rev: number, patch: object) =>
    s.call(
      "save",
      { rev, data: { items: [{ ...item, ...patch }], modes: {} } },
      cookie,
    );
  assert.equal((await save(0, { title: item.title + "x" })).status, 400);
  assert.equal((await save(0, { note: item.note + "x" })).status, 400);
  assert.equal((await save(0, { id: "i".repeat(501) })).status, 400);
  assert.equal((await save(0, {})).status, 200);
  const old = item.note + "old";
  await s.db.query("UPDATE entries SET note=$1", [old]);
  assert.equal((await save(1, { note: old + "x" })).status, 400);
  assert.equal((await save(1, { note: old, time: "09:00" })).status, 200);
  assert.equal((await save(2, { note: old.slice(1) })).status, 200);
});
