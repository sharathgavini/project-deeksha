import { test } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { schema, write, read } from "../src/planner.ts";
import { routine } from "../web/plan.ts";
test("migration is repeatable, editing one entry preserves unrelated rows and user isolation", async () => {
  const db = new PGlite();
  try {
    await db.exec(
      "CREATE TABLE users(id serial primary key,name text,rev int default 0,data jsonb);CREATE TABLE sessions(owner int,token text,expires timestamptz);INSERT INTO sessions VALUES(1,'a',now()+interval '1 day'),(2,'b',now()+interval '1 day')",
    );
    const date = "2026-12-25",
      first = routine(date, "Normal");
    const legacy = JSON.stringify({
      items: first,
      modes: { [date]: "Normal" },
    });
    await db.query("INSERT INTO users(name,data) VALUES('a',$1),('b',$1)", [
      legacy,
    ]);
    for (let i = 0; i < 2; i++) for (const q of schema) await db.query(q);
    const patch = JSON.stringify({
      items: [{ ...first[0], status: "Done" }],
      modes: {},
    });
    assert.equal((await db.query(write, [patch, 1, 1])).rows.length, 1);
    assert.equal((await db.query(write, [patch, 1, 1])).rows.length, 0);
    for (const key of ["a", "b"]) {
      const result = (await db.query<any>(read, [key])).rows[0];
      assert.equal(result.data.items.length, 8);
      assert.equal(
        result.data.items[0].status,
        key === "a" ? "Done" : "Pending",
      );
      assert.equal(result.data.modes[date], "Normal");
    }
  } finally {
    await db.close();
  }
});
