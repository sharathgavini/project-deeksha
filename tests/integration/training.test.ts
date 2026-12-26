import assert from "node:assert/strict";
import { test } from "node:test";
import { refsOf, type Rec } from "../../src/contracts/records.ts";
import { write } from "../../src/planner.ts";
import { missingRefs, readRecords, writeRecords } from "../../src/records.ts";
import { item, make, ride, sleep, today } from "../fixtures/training.ts";
import { createDatabase } from "../helpers/database.ts";

test("training records persist by owner and reject links to other accounts", async () => {
  const db = await createDatabase();
  try {
    const block = item("ride", today, { title: "Cycling" });
    await db.query(write, [
      JSON.stringify({ items: [block], modes: {} }),
      1,
      0,
    ]);
    const save = async (owner: number, rev: number, changes: Rec[]) =>
      (await db.query<any>(writeRecords, [JSON.stringify(changes), owner, rev]))
        .rows.length;
    const all = async (owner: number) =>
      (await db.query<any>(readRecords, [owner])).rows[0].records as Rec[];
    const target = make("rideTarget", "t1", {
      entry: "ride",
      day: today,
      km: 25,
      minutes: null,
      power: null,
      note: "",
    });
    const mine = [target, ride("r1", today, { km: 0, entry: "ride" })];
    assert.equal(await save(1, 1, mine), 1);
    assert.deepEqual(await all(1), mine);
    assert.deepEqual(await all(2), []);
    const missing = async (owner: number) =>
      (await db.query(missingRefs, [JSON.stringify(refsOf(mine)), owner])).rows
        .length;
    assert.equal(await missing(1), 0);
    assert.equal(await missing(2), 1);
    // One target per block. Replacing it archives the old one.
    await assert.rejects(save(1, 2, [{ ...target, id: "t2" }]));
    assert.equal(
      await save(1, 2, [
        { ...target, archived: true },
        { ...target, id: "t2" },
      ]),
      1,
    );
    // The same night twice is one record with the correction.
    assert.equal(await save(1, 3, [sleep(today, 400)]), 1);
    assert.equal(await save(1, 4, [sleep(today, 430)]), 1);
    const nights = (await all(1)).filter((r) => r.kind === "sleep");
    assert.deepEqual(
      nights.map((r) => (r.body as any).minutes),
      [430],
    );
  } finally {
    await db.close();
  }
});
