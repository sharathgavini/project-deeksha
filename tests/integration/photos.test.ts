// Photos of food belong to one person, go for good with their log, and never
// hold back a log when they are lost.
import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import type { Page } from "../../src/contracts/history.ts";
import type { Bodies, Rec } from "../../src/contracts/records.ts";
import { samplePhoto } from "../../scripts/samplePhoto.ts";
import { startServer } from "../helpers/server.ts";

const idOf = (n: number) =>
  "00000000-0000-4000-8000-" + String(n).padStart(12, "0");
const small = samplePhoto(320, 1);
const large = samplePhoto(1600, 1);
const food = (
  id: string,
  body: Partial<Bodies["food"]> = {},
  archived = false,
): Rec<"food"> => ({
  ...{ kind: "food", id, parent: null, archived },
  body: {
    ...{ day: "2026-03-10", time: "", slot: "Lunch", title: "Plate" },
    ...{ portions: 1, items: [], note: "", ...body },
  },
});
async function open(t: TestContext) {
  const server = await startServer();
  t.after(server.stop);
  const person = async (name: string) => {
    const cookie = await server.join(name);
    let rev = 0;
    return {
      cookie,
      get: (path: string) =>
        fetch(server.origin + path, { headers: { cookie } }),
      send: (n: number, headers = {}) =>
        server.photo(idOf(n), small, large, cookie, headers),
      save: async (...changes: Rec[]) => {
        const { status } = await server.call("track", { rev, changes }, cookie);
        if (status === 200) rev++;
        return status;
      },
      photos: async (search = {}) => {
        const answer = await server.call(
          "history",
          { view: "photos", ...search },
          cookie,
        );
        assert.equal(answer.status, 200);
        return (await answer.json()) as Page;
      },
    };
  };
  const stored = async () =>
    (
      await server.db.query<{ id: string }>("SELECT id FROM photos ORDER BY id")
    ).rows.map((r) => r.id);
  return { server, stored, a: await person("ann"), b: await person("ben") };
}

test("a photo is only for the person who logged it", async (t) => {
  const { server, stored, a, b } = await open(t);
  assert.equal((await a.send(1)).status, 200);
  assert.equal(await a.save(food("one", { photo: idOf(1) })), 200);
  // A partner in the same household too.
  const home = async (cookie: string, body: object) =>
    (await (await server.call("home", body, cookie)).json()) as {
      code: string;
    };
  await home(a.cookie, { action: "start" });
  const { code } = await home(a.cookie, { action: "invite" });
  await home(b.cookie, { action: "join", code });

  const path = "/photo/" + idOf(1);
  for (const [at, bytes] of [
    [path, large],
    [path + "/small", small],
  ] as const) {
    const mine = await a.get(at);
    assert.equal(mine.status, 200);
    assert.equal(mine.headers.get("content-type"), "image/jpeg");
    assert.equal(mine.headers.get("cache-control"), "no-store");
    assert.match(mine.headers.get("content-security-policy")!, /sandbox/);
    assert.deepEqual(Buffer.from(await mine.arrayBuffer()), bytes);
    for (const answer of [
      await b.get(at),
      await fetch(server.origin + at),
      await b.get("/photo/" + idOf(9)),
    ])
      assert.deepEqual([answer.status, await answer.text()], [404, "{}"]);
  }
  // Someone else's log with the same ID neither shows nor deletes it.
  assert.equal(await b.save(food("one", { photo: idOf(1) })), 200);
  assert.equal((await b.get(path)).status, 404);
  assert.equal(await b.save(food("one")), 200);
  assert.deepEqual(await stored(), [idOf(1)]);
  assert.equal((await b.photos()).records.length, 0);
});

test("a photo that is no small picture is refused", async (t) => {
  const { server, stored, a } = await open(t);
  const send = async (one: Buffer, two: Buffer, id = idOf(1), headers = {}) =>
    (await server.photo(id, one, two, a.cookie, headers)).status;
  assert.equal(await send(small, samplePhoto(1608, 1)), 400);
  assert.equal(await send(samplePhoto(328, 1), large), 400);
  assert.equal(await send(small, Buffer.from("<script>")), 400);
  assert.equal(await send(Buffer.alloc(0), large), 400);
  assert.equal(await send(small, Buffer.alloc(1024 * 1024 + 1)), 413);
  assert.equal(await send(Buffer.alloc(65 * 1024), large), 413);
  assert.equal(await send(small, large, "../../etc/passwd"), 400);
  const plain = { "Content-Type": "text/plain" };
  assert.equal(await send(small, large, idOf(1), plain), 403);
  assert.equal(await send(small, large, idOf(1), { origin: "x" }), 403);
  assert.equal(
    (await server.photo(idOf(1), small, large, "deeksha=none")).status,
    401,
  );
  assert.deepEqual(await stored(), []);
  // The note of a camera never reaches the database.
  const note = Buffer.from("\xff\xe1\0\x0bGPS12.97N", "latin1");
  const noted = Buffer.concat([large.subarray(0, 2), note, large.subarray(2)]);
  assert.equal(await send(small, noted), 200);
  const kept = await (await a.get("/photo/" + idOf(1))).arrayBuffer();
  assert.deepEqual(Buffer.from(kept), large);
  // The limit of an account counts what is there.
  await server.db.query("UPDATE photos SET size=2147483647");
  assert.equal(await send(small, large, idOf(2)), 400);
  // Sending the first again is no second one.
  assert.equal(await send(small, large), 200);
  assert.deepEqual(await stored(), [idOf(1)]);
});

test("a photo goes for good with its log, and an unused one after a day", async (t) => {
  const { server, stored, a } = await open(t);
  for (const n of [1, 2, 3, 4, 5]) await a.send(n);
  const logs = [1, 2, 3, 4].map((n) => food("f" + n, { photo: idOf(n) }));
  assert.equal(await a.save(...logs), 200);
  // Removed from the log, replaced, and archived. An archived one has none.
  assert.equal(await a.save(food("f1"), food("f2", { photo: idOf(5) })), 200);
  assert.equal(await a.save({ ...logs[2], archived: true }), 400);
  assert.equal(await a.save(food("f3", {}, true)), 200);
  assert.deepEqual(await stored(), [idOf(4), idOf(5)]);
  // Another change of the log leaves it. A refused one too.
  assert.equal(await a.save(food("f4", { photo: idOf(4), note: "Good" })), 200);
  await server.call("track", { rev: 0, changes: [food("f4")] }, a.cookie);
  assert.deepEqual(await stored(), [idOf(4), idOf(5)]);

  // Sent, but the log was never saved.
  await a.send(6);
  await a.send(7);
  assert((await stored()).includes(idOf(6)));
  await server.db.query("UPDATE photos SET created=now()-interval '2 days'");
  await a.send(8);
  assert.deepEqual(await stored(), [idOf(4), idOf(5), idOf(8)]);
});

test("a log stays usable after its photo was lost", async (t) => {
  const { server, a } = await open(t);
  await a.send(1);
  const log = food("one", { photo: idOf(1) });
  assert.equal(await a.save(log), 200);
  // As after restoring the nightly dump alone.
  await server.db.query("DELETE FROM photos");
  assert.equal((await a.get("/photo/" + idOf(1))).status, 404);
  assert.equal((await a.photos()).records.length, 1);
  const body = { ...log.body, note: "Still here" };
  assert.equal(await a.save({ ...log, body }), 200);
});

test("photos are found by meal and dish, the latest first", async (t) => {
  const { a } = await open(t);
  const item = { name: "Paneer", quantity: null, unit: "g" as const };
  const none = { kcal: null, protein: null, carbs: null, fat: null };
  const day = (n: number) =>
    new Date(Date.UTC(2026, 0, 1 + n)).toISOString().slice(0, 10);
  const plan: Rec<"meal"> = {
    ...{ kind: "meal", id: "plan", parent: null, archived: false },
    body: {
      ...{ day: day(2), time: "", slot: "Dinner", title: "Thali" },
      ...{ portions: 1, items: [], note: "", steps: "" },
    },
  };
  assert.equal(
    await a.save(
      plan,
      ...Array.from({ length: 40 }, (_, n) =>
        food("f" + n, { day: day(n), photo: idOf(n), title: "Dal " + n }),
      ),
      { ...food("p", { day: day(2), photo: idOf(90) }), parent: "plan" },
      food("old", { day: day(50), slot: "Snack", photo: idOf(91) }),
      food("pre", {
        ...{ day: day(51), slot: "Snack", meal: "preworkout" },
        ...{ photo: idOf(92), items: [{ ...item, ...none, fibre: null }] },
      }),
      food("bare", { day: day(60) }),
    ),
    200,
  );
  const ids = (page: Page) => page.records.map((r) => r.id).sort();
  const first = await a.photos();
  assert.equal(first.records.length, 30);
  assert(ids(first).includes("pre") && !ids(first).includes("bare"));
  const rest = await a.photos({ after: first.next });
  assert.equal(rest.next, null);
  // The rest comes with the plan that one of them logs.
  assert.equal(rest.records.length, 14);
  assert(ids(rest).includes("plan"));
  // An old Snack counts as the mid-day one.
  assert.deepEqual(ids(await a.photos({ meal: "midday" })), ["old"]);
  assert.deepEqual(ids(await a.photos({ meal: "preworkout" })), ["pre"]);
  assert.deepEqual(ids(await a.photos({ text: "paNEER" })), ["pre"]);
  assert.deepEqual(ids(await a.photos({ text: "dal 39", meal: "lunch" })), [
    "f39",
  ]);
  assert.deepEqual(ids(await a.photos({ text: "kcal" })), []);
});
