// The version of the database, and what a start does with it. With
// TEST_DATABASE_URL the last test also runs on a real PostgreSQL.
import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { accessSchema } from "../../src/auth/access.ts";
import { dailyNoteSchema } from "../../src/planning/dailyNote.ts";
import { garminSchema } from "../../src/health/garmin.ts";
import { calendarSchema } from "../../src/planning/calendar.ts";
import { oauthSchema } from "../../src/auth/oauth.ts";
import { photoSchema } from "../../src/media/photos.ts";
import { databaseSchema, updateSchema } from "../../src/schema.ts";
import { sampleChanges } from "../../scripts/sample.ts";
import {
  createDatabase,
  fill,
  openStore,
  postgresUrl,
  queryOf,
  savedBy,
} from "../helpers/database.ts";

const empty = (t: TestContext) => {
  const db = new PGlite();
  t.after(() => db.close());
  return db;
};
const versions = async (db: PGlite) =>
  (await db.query("SELECT version,applied FROM schema_version ORDER BY 1"))
    .rows as { version: number; applied: Date }[];
const tables = async (db: PGlite) =>
  (
    await db.query<{ name: string }>(
      "SELECT relname||':'||relkind::text AS name FROM pg_class WHERE relnamespace='public'::regnamespace ORDER BY 1",
    )
  ).rows.map((r) => r.name);

test("a fresh database gets its tables and version, and a second start changes nothing", async (t) => {
  const db = empty(t);
  await updateSchema(queryOf(db));
  const first = await versions(db);
  assert.deepEqual(
    first.map((v) => v.version),
    [1],
  );
  const before = await tables(db);
  assert(before.includes("entries:r"));
  const sent: string[] = [];
  const query = queryOf(db);
  await updateSchema(
    Object.assign((sql: string) => query(sql), {
      ...query,
      transaction: (work: any) =>
        query.transaction((own) =>
          work((sql: string, args?: string[]) => {
            sent.push(sql);
            return own(sql, args);
          }),
        ),
    }) as typeof query,
  );
  assert.deepEqual(await versions(db), first);
  assert.deepEqual(await tables(db), before);
  // The lock, the table of versions and the question for the version. The rest
  // adds what the app from before does not know, so that it can still start.
  assert(sent.slice(3).every((sql) => / IF NOT EXISTS /.test(sql)));
  assert.deepEqual(sent.slice(3), [
    ...photoSchema,
    ...accessSchema,
    ...oauthSchema,
    ...calendarSchema,
    ...garminSchema,
    ...dailyNoteSchema,
  ]);
});

test("a database from before versions is taken over with everything in it", async (t) => {
  const db = await createDatabase();
  t.after(() => db.close());
  await fill(db, 1, {
    items: [
      {
        ...{ id: "a", title: "Pay rent", area: "Life", date: "2026-03-18" },
        ...{ time: "09:00", note: "By card", status: "Done" },
      },
    ],
    records: sampleChanges("2026-03-18"),
  });
  const before = await savedBy(db, 1);
  await updateSchema(queryOf(db));
  await updateSchema(queryOf(db));
  assert.deepEqual(await savedBy(db, 1), before);
  assert.equal((await versions(db)).length, 1);
  // The image from before versions runs every statement on every start.
  for (const sql of databaseSchema) await db.query(sql);
  assert.deepEqual(await savedBy(db, 1), before);
});

test("a step that fails leaves nothing of itself or of the ones before it", async (t) => {
  const db = empty(t);
  const one = ["CREATE TABLE one(id int)"];
  const broken = ["CREATE TABLE two(id int)", "CREATE TABLE two(id int)"];
  await assert.rejects(updateSchema(queryOf(db), [one, broken]), /two/);
  assert.deepEqual(await tables(db), []);
});

test("only the missing steps run, and an older app refuses the database", async (t) => {
  const db = empty(t);
  await updateSchema(queryOf(db));
  const all = [["SELECT 1"], ["CREATE TABLE later(id int)"]];
  await updateSchema(queryOf(db), all);
  assert.deepEqual(
    (await versions(db)).map((v) => v.version),
    [1, 2],
  );
  const before = await tables(db);
  await assert.rejects(
    updateSchema(queryOf(db)),
    /version 2 and this app only knows 1/,
  );
  assert.deepEqual(await tables(db), before);
});

test(
  "two servers that start at once on PostgreSQL apply each step once",
  { skip: !postgresUrl && "TEST_DATABASE_URL is not set" },
  async (t) => {
    const { db, query } = await openStore();
    t.after(() => db.close());
    // Fails when it runs twice.
    const steps = [["CREATE TABLE once(id int)"]];
    await Promise.all([updateSchema(query, steps), updateSchema(query, steps)]);
    assert.equal((await versions(db)).length, 1);
  },
);
