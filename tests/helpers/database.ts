import { PGlite } from "@electric-sql/pglite";
import type { Item, Mode } from "../../src/contracts/plan.ts";
import { parents, type Rec } from "../../src/contracts/records.ts";
import { liteDatabase } from "../../src/database.ts";
import { databaseSchema } from "../../src/schema.ts";

// An in-memory database as the server creates it, with accounts 1, 2 and so on.
// It is set up twice, since the server does that on every start.
export async function createDatabase(names = ["a", "b"]) {
  const db = new PGlite();
  for (let start = 0; start < 2; start++)
    for (const sql of databaseSchema) await db.query(sql);
  for (const name of names)
    await db.query("INSERT INTO users(name) VALUES($1)", [name]);
  return db;
}

// The same database as the server's own code uses it.
export const queryOf = (db: PGlite) => liteDatabase(db);

// Everything that one account has saved, read without the app's own statements.
export async function savedBy(db: PGlite, owner: number) {
  const rows = async <Row>(sql: string) =>
    (await db.query<Row>(sql, [owner])).rows;
  const items = await rows<{ item: Item }>(
    "SELECT jsonb_strip_nulls(jsonb_build_object('id',id,'title',title,'area',area,'date',day,'time',at_time,'status',status,'note',note,'kind',kind,'timing',timing,'removed',to_jsonb(entries)->'removed')) AS item FROM entries WHERE owner=$1 ORDER BY day,at_time,id",
  );
  const modes = await rows<{ day: string; mode: Mode }>(
    "SELECT day,mode FROM day_modes WHERE owner=$1",
  );
  const templates = await rows<{ name: string; slots: unknown }>(
    "SELECT name,slots FROM routine_templates WHERE owner=$1",
  );
  return {
    items: items.map((r) => r.item),
    modes: Object.fromEntries(modes.map((m) => [m.day, m.mode])),
    templates: Object.fromEntries(templates.map((t) => [t.name, t.slots])),
    records: await rows<Rec>(
      "SELECT kind,id,parent,archived,body FROM records WHERE owner=$1 ORDER BY seq",
    ),
  };
}

// Puts rows straight into the tables, in this order, as many saves would have
// done. Parents come first.
export async function fill(
  db: PGlite,
  owner: number,
  { items = [], modes = {}, records = [] }: Partial<Saved>,
) {
  await db.query(
    `INSERT INTO entries(owner,id,title,area,day,at_time,status,note,kind,timing) SELECT $1,id,title,area,date,time,status,note,kind,timing
FROM jsonb_to_recordset($2) AS x(id text,title text,area text,date text,time text,status text,note text,kind text,timing jsonb)`,
    [owner, JSON.stringify(items)],
  );
  // On its own, as a table of before removal has no such column.
  for (const { id, removed } of items)
    if (removed)
      await db.query("UPDATE entries SET removed=$3 WHERE owner=$1 AND id=$2", [
        owner,
        id,
        removed,
      ]);
  await db.query(
    "INSERT INTO day_modes SELECT $1,key,value FROM jsonb_each_text($2)",
    [owner, JSON.stringify(modes)],
  );
  const rows = records.map((r) => ({
    ...r,
    parent_kind: r.parent && parents[r.kind],
  }));
  await db.query(
    `INSERT INTO records(owner,kind,id,parent_kind,parent,archived,body) SELECT $1,kind,id,parent_kind,parent,archived,body
FROM jsonb_to_recordset($2) AS x(kind text,id text,parent_kind text,parent text,archived boolean,body jsonb)`,
    [owner, JSON.stringify(rows)],
  );
  await db.query("UPDATE users SET rev=rev+1 WHERE id=$1", [owner]);
}
type Saved = { items: Item[]; modes: Record<string, Mode>; records: Rec[] };
