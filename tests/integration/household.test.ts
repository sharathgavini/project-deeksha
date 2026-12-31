import assert from "node:assert/strict";
import { test } from "node:test";
import type { Shared } from "../../src/contracts/household.ts";
import { householdRoutes } from "../../src/household/household.ts";
import { dish, milk, oats, week } from "../fixtures/household.ts";
import {
  createDatabase,
  openStore,
  postgresUrl,
  queryOf,
} from "../helpers/database.ts";

test("two accounts share a household and a third sees nothing", async () => {
  const db = await createDatabase(["a", "b", "c"]);
  const routes = householdRoutes(queryOf(db), () => week);
  const call = async (
    owner: number,
    path: "home" | "share" | "tick",
    body: object = {},
  ) => {
    const [status, data] = await routes[path](String(owner), { ...body });
    return { status, ...(data as any) };
  };
  const act = (owner: number, action: string, more = {}) =>
    call(owner, "home", { action, ...more });
  const get = async (owner: number) =>
    (await call(owner, "home", { from: "2026-01-05" })).home;
  assert.equal(await get(1), null);
  assert.equal((await act(1, "invite")).status, 409);
  const { home: mine } = await act(1, "start");
  assert.deepEqual(mine.members, [{ id: 1, name: "a" }]);
  await assert.rejects(act(1, "start"));
  // Planned alone first, and brought along on joining.
  await act(2, "start");
  const solo = await get(2);
  const early = dish("early", week, [milk], { portions: { 2: 1 } });
  const put = (owner: number, at: any, ...changes: Shared[]) =>
    call(owner, "share", { home: at.id, rev: at.rev, changes });
  assert.equal((await put(2, solo, early)).status, 200);
  const old = await act(1, "invite");
  const { code } = await act(1, "invite");
  assert.equal((await act(2, "join", { code: old.code })).status, 404);
  const before = await get(1);
  assert.equal((await act(1, "join", { code })).status, 404);
  assert.deepEqual(await get(1), before);
  assert.equal((await act(2, "join", { code: ` ${code} ` })).status, 200);
  assert.equal((await act(3, "join", { code })).status, 404);
  assert.equal((await act(1, "invite")).status, 409);
  let now = await get(1);
  assert.deepEqual(
    now.members.map((m: any) => m.name),
    ["a", "b"],
  );
  assert.deepEqual(
    now.shared.map((s: any) => s.id),
    ["early"],
  );
  // Both change the plan, and a stale change is refused whole.
  await act(3, "start");
  const other = await act(3, "invite");
  assert.equal((await act(1, "join", { code: other.code })).status, 404);
  assert.deepEqual(await get(1), now);
  assert.equal((await put(1, now, dish("one", week, [oats]))).status, 200);
  assert.equal((await put(2, now, dish("two", week, [oats]))).status, 409);
  now = await get(2);
  assert.equal(now.me, 2);
  assert.equal((await put(2, now, dish("two", week, [oats]))).status, 200);
  assert.equal((await get(1)).shared.length, 3);
  assert.equal((await get(1)).shared[2].author, 2);
  // Ticks never conflict, not even with an older copy or with the plan.
  now = await get(1);
  let taps = 0;
  const tick = (
    owner: number,
    key: string,
    done = true,
    n = ++taps,
    client = "page-" + owner,
  ) =>
    call(owner, "tick", {
      home: now.id,
      id: week + "|" + key,
      body: { week, done, quantity: 100, unknown: 0 },
      client,
      n,
    });
  const ticked = await Promise.all([tick(1, "g|oats"), tick(2, "ml|milk")]);
  assert.deepEqual(
    ticked.map((t) => t.status),
    [200, 200],
  );
  assert.equal((await tick(2, "g|oats", false)).ticks, 3);
  assert.equal((await put(1, now, dish("one", week, [milk]))).status, 200);
  const seen = await get(1);
  const ticks = seen.shared.filter((s: any) => s.kind === "tick");
  assert.deepEqual(
    ticks.map((t: any) => [t.body.done, t.author]),
    [
      [false, 2],
      [true, 2],
    ],
  );
  assert.deepEqual(
    await call(1, "home", {
      ...{ id: seen.id, rev: seen.rev, ticks: seen.ticks },
      from: seen.from,
    }),
    { status: 200, same: true },
  );
  // A delayed tap never undoes a later one from the same page, whatever the
  // other person did in between. Other pages and lines count on their own.
  const oatsDone = async () => {
    const all = (await get(2)).shared;
    return all.find((s: any) => s.id === week + "|g|oats").body.done;
  };
  assert.equal((await tick(1, "g|oats", true, 102)).status, 200);
  const late = await tick(1, "g|oats", false, 101);
  assert.deepEqual([late.status, late.ticks], [200, null]);
  assert.equal(await oatsDone(), true);
  assert.equal((await tick(2, "g|oats", false, 1, "phone")).ticks, 5);
  assert.equal((await tick(1, "g|oats", true, 100)).ticks, null);
  assert.equal(await oatsDone(), false);
  assert.equal((await tick(1, "ml|milk", true, 99)).ticks, 6);
  assert.equal((await tick(1, "g|oats", true, 1, "laptop")).ticks, 7);
  assert.equal(await oatsDone(), true);
  assert.equal((await tick(1, "g|oats", true, 0)).status, 400);
  assert.equal((await tick(1, "g|oats", true, 1, "")).status, 400);
  // A third account cannot read, plan or tick here, whatever ID it sends.
  assert.deepEqual((await get(3)).shared, []);
  assert.equal((await put(3, seen, dish("x", week, [oats]))).status, 409);
  assert.equal((await tick(3, "g|oats")).status, 409);
  // Leaving ends access at once, and the other keeps the plan.
  assert.equal((await act(2, "leave")).status, 200);
  assert.equal(await get(2), null);
  assert.equal((await put(2, await get(1), early)).status, 409);
  assert.equal((await get(1)).shared.length, 5);
  assert.equal((await act(1, "leave")).status, 409);
  // Guessing codes is slowed down.
  const guesses = [];
  for (let i = 0; i < 7; i++)
    guesses.push((await act(2, "join", { code: "000000000000" })).status);
  assert.equal(guesses.at(-1), 429);
  await db.close();
});

test("reciprocal joins settle on one household without a deadlock", async (t) => {
  const { db, query } = await openStore();
  t.after(() => db.close());
  await query("INSERT INTO users(name) VALUES ('a'),('b')");
  const { home } = householdRoutes(query);
  async function invite(owner: string) {
    await home(owner, { action: "start" });
    const [status, answer] = await home(owner, { action: "invite" });
    assert.equal(status, 200);
    assert.ok(answer?.code);
    return answer.code;
  }
  const first = await invite("1");
  const second = await invite("2");
  if (postgresUrl) {
    // Hold the first updated row while the other request reaches its first row.
    await query(`CREATE FUNCTION overlap() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN PERFORM pg_sleep(0.15); RETURN NEW; END $$`);
    await query(
      "CREATE TRIGGER overlap BEFORE UPDATE ON households FOR EACH ROW EXECUTE FUNCTION overlap()",
    );
  }
  const results = await Promise.all([
    home("1", { action: "join", code: second }),
    home("2", { action: "join", code: first }),
  ]);
  assert.deepEqual(results.map(([status]) => status).sort(), [200, 404]);
  const [statusA, a] = await home("1", { from: week });
  const [statusB, b] = await home("2", { from: week });
  assert.equal(statusA, 200);
  assert.equal(statusB, 200);
  assert.equal(a?.home?.members.length, 2);
  assert.equal(a.home.id, b?.home?.id);
});
