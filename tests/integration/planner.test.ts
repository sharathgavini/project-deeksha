import { PGlite } from "@electric-sql/pglite";
import assert from "node:assert/strict";
import { test } from "node:test";
import { accountSchema } from "../../src/accounts.ts";
import { write } from "../../src/planner.ts";
import { databaseSchema } from "../../src/schema.ts";
import { yearsOf } from "../fixtures/years.ts";
import { fill, savedBy } from "../helpers/database.ts";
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
      ...["entries_area", "entries_open", "records_day", "records_entry"],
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
