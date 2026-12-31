import { PGlite } from "@electric-sql/pglite";
import assert from "node:assert/strict";
import { test } from "node:test";
import { accountSchema } from "../../src/auth/accounts.ts";
import { write } from "../../src/planning/planner.ts";
import { databaseSchema } from "../../src/schema.ts";
import { yearsOf } from "../fixtures/years.ts";
import { createDatabase, fill, savedBy } from "../helpers/database.ts";
import { defaults, routine } from "../../web/features/planner/schedule.ts";

test("migration is repeatable, editing one entry preserves unrelated rows and user isolation", async () => {
  const db = new PGlite();
  try {
    for (const sql of accountSchema) await db.query(sql);
    const date = "2026-12-25",
      first = routine(date, "Normal").map(({ timing, ...item }) => item);
    first.push({
      ...first[0],
      id: date + "-2",
      title: "Office · private time block",
      time: "10:30",
      area: "Planner",
    });
    const legacy = JSON.stringify({
      items: first,
      modes: { [date]: "Normal" },
    });
    await db.query("INSERT INTO users(name,data) VALUES('a',$1),('b',$1)", [
      legacy,
    ]);
    for (let i = 0; i < 2; i++)
      for (const sql of databaseSchema) await db.query(sql);
    const patch = JSON.stringify({
      items: [{ ...first[0], status: "Done" }],
      templates: { Work: defaults("Work") },
      modes: {},
    });
    assert.equal((await db.query(write, [patch, 1, 1])).rows.length, 1);
    assert.equal((await db.query(write, [patch, 1, 1])).rows.length, 0);
    for (const [key, owner] of [
      ["a", 1],
      ["b", 2],
    ] as const) {
      const data = await savedBy(db, owner);
      assert.equal(data.items.length, 8);
      assert.equal(data.items[0].status, key === "a" ? "Done" : "Pending");
      assert.equal(data.modes[date], "Normal");
      assert.deepEqual(
        data.templates,
        key === "a" ? { Work: defaults("Work") } : {},
      );
      assert.equal(routine(date, "Normal", data.items).length, 8);
    }
  } finally {
    await db.close();
  }
});

// The tables as the server created them before it read history in parts.
const earlierSchema = [
  "CREATE TABLE users(id serial primary key, name text unique, salt text, digest text, rev int default 0, data jsonb)",
  "CREATE TABLE entries(owner int REFERENCES users(id), id text, title text NOT NULL, area text NOT NULL, day text NOT NULL, at_time text NOT NULL, status text NOT NULL, note text NOT NULL, kind text, timing jsonb, PRIMARY KEY(owner,id))",
  "CREATE INDEX entries_agenda ON entries(owner,day,at_time)",
  "CREATE TABLE day_modes(owner int REFERENCES users(id), day text, mode text NOT NULL, PRIMARY KEY(owner,day))",
  "CREATE TABLE routine_templates(owner int REFERENCES users(id), name text, slots jsonb NOT NULL, PRIMARY KEY(owner,name))",
  "CREATE TABLE records(owner int REFERENCES users(id), kind text, id text, parent_kind text, parent text, archived boolean NOT NULL, body jsonb NOT NULL, seq bigserial, PRIMARY KEY(owner,kind,id), FOREIGN KEY(owner,parent_kind,parent) REFERENCES records(owner,kind,id))",
  "CREATE UNIQUE INDEX plan_entry ON records(owner,md5(body->>'entry')) WHERE kind='plan' AND NOT archived",
  "CREATE TABLE households(id serial PRIMARY KEY, rev int NOT NULL DEFAULT 0, ticks int NOT NULL DEFAULT 0, code text UNIQUE, expires timestamptz)",
  "CREATE TABLE shared_records(household int REFERENCES households(id), kind text, id text, archived boolean NOT NULL, body jsonb NOT NULL, author int REFERENCES users(id), seq bigserial, PRIMARY KEY(household,kind,id))",
];
test("a database with a year of rows gets its new indexes and keeps every row", async () => {
  const db = new PGlite();
  try {
    for (const sql of earlierSchema) await db.query(sql);
    await db.query("INSERT INTO users(name) VALUES('a')");
    const { items, modes, records } = yearsOf({ years: 1, end: "2026-12-26" });
    await fill(db, 1, { items, modes, records });
    const before = await savedBy(db, 1);
    for (let start = 0; start < 2; start++)
      for (const sql of databaseSchema) await db.query(sql);
    assert.deepEqual(await savedBy(db, 1), before);
    assert.equal(before.records.length, records.length);
    const indexes = await db.query<{ indexname: string }>(
      "SELECT indexname FROM pg_indexes",
    );
    const names = indexes.rows.map((r) => r.indexname);
    for (const name of [
      ...["entries_area", "entries_open", "entries_removed"],
      ...["records_day", "records_entry"],
      ...[
        "records_parent",
        "records_interview",
        "records_intake",
        "shared_day",
      ],
    ])
      assert(names.includes(name), name);
  } finally {
    await db.close();
  }
});

// What a server of before FIX-02 sends for a save.
const earlierWrite = `WITH changed AS (
 UPDATE users SET rev=rev+1 WHERE id=$2 AND rev=$3 RETURNING id,rev
), e AS (
 INSERT INTO entries SELECT c.id,x.id,x.title,x.area,x.date,x.time,x.status,x.note,x.kind,x.timing
 FROM changed c CROSS JOIN LATERAL jsonb_to_recordset($1::jsonb->'items') AS x(id text,title text,area text,date text,time text,status text,note text,kind text,timing jsonb)
 ON CONFLICT(owner,id) DO UPDATE SET title=excluded.title,area=excluded.area,day=excluded.day,at_time=excluded.at_time,status=excluded.status,note=excluded.note,kind=excluded.kind,timing=excluded.timing
) SELECT rev FROM changed`;
test("a server from before removal still works on the new table, and keeps what is removed", async () => {
  const db = await createDatabase();
  try {
    const items = routine("2026-12-25", "Normal");
    const gone = { ...items[0], removed: "2026-12-26" };
    await db.query(write, [
      JSON.stringify({ items: [gone, items[1]], modes: {} }),
      1,
      0,
    ]);
    const patch = {
      items: [{ ...items[0], note: "Edited after a rollback" }, items[2]],
      modes: {},
    };
    const saved = await db.query(earlierWrite, [JSON.stringify(patch), 1, 1]);
    assert.equal(saved.rows.length, 1);
    const { items: now } = await savedBy(db, 1);
    assert.equal(now.length, 3);
    const first = now.find((i) => i.id === gone.id)!;
    assert.equal(first.removed, "2026-12-26");
    assert.equal(first.note, "Edited after a rollback");
    assert.deepEqual((await savedBy(db, 2)).items, []);
  } finally {
    await db.close();
  }
});

test("a start after a restore gives PostgreSQL the statistics it plans with", async (t) => {
  const db = await createDatabase(["ann"]);
  t.after(() => db.close());
  await fill(db, 1, yearsOf({ years: 1, end: "2026-03-20" }));
  // As pg_restore leaves it: building the index counted the rows, and nothing
  // is known about what is in them.
  await db.exec("DELETE FROM pg_statistic; REINDEX TABLE records");
  const known = async () =>
    (
      await db.query<{ tablename: string }>(
        "SELECT DISTINCT tablename FROM pg_stats WHERE tablename IN ('entries','records') ORDER BY 1",
      )
    ).rows.map((r) => r.tablename);
  const plan = async () =>
    JSON.stringify(
      (
        await db.query(
          "EXPLAIN SELECT * FROM records WHERE owner=1 AND kind='progress' AND id='x' LIMIT 1",
        )
      ).rows,
    );
  assert.deepEqual(await known(), []);
  assert.match(await plan(), /records_day/);
  for (const sql of databaseSchema) await db.query(sql);
  assert.deepEqual(await known(), ["entries", "records"]);
  assert.match(await plan(), /records_pkey/);
});
