import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import type { Home, Shared } from "../../src/contracts/household.ts";
import { householdRoutes } from "../../src/household/household.ts";
import { dish, oats } from "../fixtures/household.ts";
import { createDatabase, queryOf } from "../helpers/database.ts";

// Each person of one database with the household routes in short.
async function open(t: TestContext, today?: () => string) {
  const names = ["a", "b"];
  const db = await createDatabase(names);
  t.after(() => db.close());
  const routes = householdRoutes(queryOf(db), today);
  return names.map((_, i) => {
    const owner = String(i + 1);
    const act = async (action: string, code?: string) => {
      const [status, body] = await routes.home(owner, { action, code });
      return { status, ...(body as { code?: string; home?: Home }) };
    };
    const get = async () => {
      const [, body] = await routes.home(owner, { from: "2026-01-05" });
      return (body as { home: Home }).home;
    };
    const share = async (...changes: Shared[]) => {
      const { id, rev } = await get();
      const sent = changes.map(({ author: _, ...c }) => c);
      const answer = { home: id, rev, changes: sent };
      return (await routes.share(owner, answer))[0];
    };
    return { act, get, share };
  });
}

test("names of meals belong to the household and survive joining", async (t) => {
  const [a, b] = await open(t);
  const slot = (id: string, name: string): Shared => ({
    kind: "slot",
    id,
    archived: false,
    body: { name, order: 1, hidden: false },
  });
  await a.act("start");
  await b.act("start");
  assert.equal(await a.share(slot("breakfast", "First bite")), 200);
  assert.equal(
    await b.share(slot("breakfast", "Morning"), slot("own-1", "Shake")),
    200,
  );
  const { code } = await a.act("invite");
  assert.equal((await b.act("join", code)).status, 200);
  // The ones of the household that was joined count.
  const names = (home: Home) =>
    home.shared.flatMap((s) => (s.kind === "slot" ? s.body.name : []));
  assert.deepEqual(names(await b.get()).sort(), ["First bite", "Shake"]);
  assert.deepEqual(await a.get().then(names), await b.get().then(names));
});

test("a planned day that is over cannot be changed by either person", async (t) => {
  let today = "2026-12-28";
  const [a, b] = await open(t, () => today);
  await a.act("start");
  const { code } = await a.act("invite");
  await b.act("join", code);
  const lunch = dish("lunch", "2026-12-28", [oats]);
  const later = dish("later", "2026-12-30", []);
  assert.equal(await a.share(lunch, later), 200);
  assert.equal(await b.share({ ...lunch, archived: true }), 200);
  assert.equal(await a.share(lunch), 200);
  today = "2026-12-29";
  const before = await a.get();
  const moved = { ...lunch, body: { ...lunch.body, day: "2026-12-30" } };
  const back = { ...later, body: { ...later.body, day: "2026-12-28" } };
  for (const change of [{ ...lunch, archived: true }, moved, back]) {
    assert.equal(await a.share(change), 403);
    assert.equal(await b.share(dish("new", "2026-12-31", []), change), 403);
  }
  assert.deepEqual(await a.get(), before);
  assert.equal(await b.share({ ...later, archived: true }), 200);
});

test("the past days of a repeat cannot change, and its future can", async (t) => {
  let today = "2026-12-28";
  const [a, b] = await open(t, () => today);
  await a.act("start");
  const { code } = await a.act("invite");
  await b.act("join", code);
  const { day: _, ...body } = dish("oats", today, [oats]).body;
  const rule = { every: "day", n: 1, until: "" as string } as const;
  const row = {
    ...({ kind: "repeat", id: "oats", archived: false } as const),
    body: { ...body, ...rule, days: [], skip: [], from: today },
  };
  const put = (patch: Partial<typeof row.body>) => ({
    ...row,
    body: { ...row.body, ...patch },
  });
  assert.equal(await a.share(put({ from: "2026-12-27" })), 403);
  assert.equal(await a.share(row), 200);
  // On its first day everything about it can still change.
  assert.equal(await b.share(put({ title: "Oat bowl" })), 200);
  assert.equal(await b.share(row), 200);
  today = "2026-12-31";
  for (const change of [
    put({ title: "Oat bowl" }),
    put({ from: "2026-12-31" }),
    put({ until: "2026-12-29" }),
    { ...row, archived: true },
    // A day of it that is over, and one that is stored under another day.
    dish("oats-2026-12-30", "2026-12-30", []),
    dish("oats-2026-12-30", "2027-01-02", []),
  ])
    assert.equal(await b.share(change), 403, JSON.stringify(change));
  assert.equal(await b.share(dish("oats-2026-12-31", today, [])), 200);
  assert.equal(await b.share(put({ until: "2027-01-31" })), 200);
  assert.equal(await b.share(put({ until: "2026-12-30" })), 200);
  // It stays over, once it is.
  today = "2027-01-02";
  assert.equal(await a.share(put({})), 403);
});

test("vegetarian days are changed by their own person, from today on", async (t) => {
  let today = "2026-12-28";
  const [a, b] = await open(t, () => today);
  await a.act("start");
  const { code } = await a.act("invite");
  await b.act("join", code);
  const { me } = await a.get();
  const chosen = (sets: { from: string; days: number[] }[], id = me) => ({
    ...({ kind: "vegDays", id: String(id), archived: false } as const),
    body: { sets },
  });
  const first = { from: today, days: [0] };
  assert.equal(await b.share(chosen([first])), 403);
  assert.equal(await a.share(chosen([{ from: "2026-12-27", days: [0] }])), 403);
  assert.equal(await a.share(chosen([first])), 200);
  assert.equal(await a.share(chosen([{ from: today, days: [0, 5] }])), 200);
  today = "2026-12-30";
  const kept = { from: "2026-12-28", days: [0, 5] };
  const next = { from: today, days: [2] };
  for (const sets of [[], [next], [first, next]])
    assert.equal(await a.share(chosen(sets)), 403, JSON.stringify(sets));
  assert.equal(await a.share(chosen([kept, next])), 200);
  assert.equal(await b.share(chosen([kept])), 403);
});

test("a whole meal batch is refused when any portion is for a non-member", async (t) => {
  const today = "2026-12-28";
  const [a, b] = await open(t, () => today);
  await a.act("start");
  await b.act("join", (await a.act("invite")).code);
  const current = dish("valid", today, [oats]);
  const outsider = dish("bad", today, [], { portions: { 1: 1, 3: 1 } });
  const { day, ...body } = outsider.body;
  const before = await a.get();
  for (const bad of [
    outsider,
    dish("alias", today, [], { portions: { "01": 1 } }),
    {
      kind: "repeat",
      id: "repeat",
      archived: false,
      body: {
        ...body,
        from: day,
        until: "",
        every: "day",
        n: 1,
        days: [],
        skip: [],
      },
    },
    {
      kind: "template",
      id: "template",
      archived: false,
      body: { title: "My day", days: 1, dishes: [{ ...body, offset: 0 }] },
    },
  ] as Shared[]) {
    assert.equal(await b.share(current, bad), 403);
    assert.deepEqual(await a.get(), before);
  }
  assert.equal(await a.share(current), 200);
  await b.act("leave");
  assert.equal(await a.share(current), 403);
  assert.equal(
    await a.share(dish("valid", today, [], { portions: { 1: 1 } })),
    200,
  );
});
