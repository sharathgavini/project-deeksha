import { PGlite } from "@electric-sql/pglite";
import assert from "node:assert/strict";
import { test } from "node:test";
import { accountSchema } from "../../src/accounts.ts";
import { read, write } from "../../src/planner.ts";
import { databaseSchema } from "../../src/schema.ts";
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
    await db.query(
      "INSERT INTO sessions(owner,token,expires) VALUES(1,'a',now()+interval '1 day'),(2,'b',now()+interval '1 day')",
    );
    for (let i = 0; i < 2; i++)
      for (const sql of databaseSchema) await db.query(sql);
    const patch = JSON.stringify({
      items: [{ ...first[0], status: "Done" }],
      templates: { Work: defaults("Work") },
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
      assert.deepEqual(
        result.data.templates,
        key === "a" ? { Work: defaults("Work") } : {},
      );
      assert.equal(routine(date, "Normal", result.data.items).length, 8);
    }
  } finally {
    await db.close();
  }
});
