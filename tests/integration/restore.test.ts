import assert from "node:assert/strict";
import { startServer } from "../helpers/server.ts";
import { yearsOf } from "../fixtures/years.ts";
import { test } from "node:test";
import { createDatabase, queryOf, savedBy } from "../helpers/database.ts";
import { restoreRoute } from "../../src/archive/restore.ts";
import { pagesOf } from "../../web/features/progress/importPages.ts";

test("legacy preview writes nothing, confirmed import skips collisions, preserves archives and owner boundaries", async (t) => {
  const db = await createDatabase();
  t.after(() => db.close());
  const restore = restoreRoute(queryOf(db));
  const item = {
    id: "one",
    title: "Study",
    area: "Learn",
    date: "2026-01-01",
    time: "",
    status: "Done",
    note: "",
    removed: "2026-01-03",
  };
  const legacy = { items: [item], modes: { "2026-01-01": "Recovery" } };
  const [page] = pagesOf(legacy);
  const execute = (rev: number, apply: boolean, data = page) =>
    restore("1", { rev, apply, page: data });
  assert.deepEqual(await execute(0, false), [
    200,
    { rev: 0, added: 2, skipped: 0 },
  ]);
  assert.equal((await savedBy(db, 1)).items.length, 0);
  assert.deepEqual(await execute(0, true), [
    200,
    { rev: 1, added: 2, skipped: 0 },
  ]);
  assert.equal((await execute(0, true))[0], 409);
  const [changed] = pagesOf({
    version: 1,
    data: {
      items: [{ ...item, title: "changed" }],
      modes: { "2026-01-01": "Normal" },
    },
  });
  assert.deepEqual(await execute(1, true, changed), [
    200,
    { rev: 1, added: 0, skipped: 2 },
  ]);
  assert.deepEqual((await savedBy(db, 1)).items, [item]);
  assert.equal((await savedBy(db, 2)).items.length, 0);
  assert.equal((await execute(1, true, { ...page, records: [{}] }))[0], 400);
  assert.throws(() => pagesOf({ version: 2, ...legacy }));
  assert.throws(() => pagesOf({ ...legacy, items: [item, item] }));
  assert.equal(
    pagesOf({
      ...legacy,
      items: Array.from({ length: 501 }, (_, i) => ({
        ...item,
        id: String(i),
      })),
    }).length,
    3,
  );
});

test("one year in bounded pages can resume after interruption without replacing data", async (t) => {
  const db = await createDatabase();
  t.after(() => db.close());
  const restore = restoreRoute(queryOf(db));
  const data = yearsOf({ years: 1, end: "2026-12-20" });
  const pages = pagesOf({ version: 1, ...data });
  let rev = 0;
  for (const page of [pages[0], ...pages]) {
    const result = await restore("1", { rev, apply: true, page });
    assert.equal(result[0], 200, "batch " + rev);
    if (result[0] === 200) rev = result[1].rev;
  }
  const saved = await savedBy(db, 1);
  assert.equal(saved.items.length, data.items.length);
  assert.equal(saved.records.length, data.records.length);
  assert.equal(rev, pages.length);
});

test("switching accounts refuses preview and write even when both revisions match", async (t) => {
  const server = await startServer();
  t.after(server.stop);
  await server.join("Ada");
  const cookie = await server.join("Ben");
  const [page] = pagesOf({ items: [], modes: { "2026-01-01": "Minimum" } });
  for (const apply of [false, true]) {
    const response = await fetch(server.origin + "/restore", {
      method: "POST",
      headers: {
        origin: server.origin,
        cookie,
        "Content-Type": "application/json",
        "X-Account": "1",
      },
      body: JSON.stringify({ page, rev: 0, apply }),
    });
    assert.equal(response.status, 401);
  }
  assert.deepEqual((await savedBy(server.db, 2)).modes, {});
});
