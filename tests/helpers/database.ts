import { PGlite } from "@electric-sql/pglite";
import type { Query } from "../../src/database.ts";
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
export const queryOf =
  (db: PGlite): Query =>
  async <Row>(sql: string, args: (string | Buffer)[] = []) =>
    (await db.query<Row>(sql, args)).rows;
