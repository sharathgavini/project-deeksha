import assert from "node:assert/strict";
import { test } from "node:test";
import { refsOf, validChanges, type Rec } from "../../src/contracts/records.ts";
import { missingRefs, readRecords, writeRecords } from "../../src/records.ts";
import { portionsOf } from "../../web/features/nutrition/portions.ts";
import {
  drink,
  eaten,
  meal,
  milk,
  oats,
  porridge,
} from "../fixtures/nutrition.ts";
import { createDatabase } from "../helpers/database.ts";

test("food records persist by owner and keep a planned meal after edits", async () => {
  const db = await createDatabase();
  const write = async (owner: number, rev: number, changes: Rec[]) => {
    assert(validChanges(changes));
    return (await db.query(writeRecords, [JSON.stringify(changes), owner, rev]))
      .rows.length;
  };
  const read = async (owner: number) =>
    ((await db.query(readRecords, [owner])).rows[0] as any).records as Rec[];
  const plan = meal("m", portionsOf(porridge.body, 2), { portions: 2 });
  assert.equal(await write(1, 0, [porridge]), 1);
  assert.equal(await write(1, 1, [plan]), 1);
  assert.equal(
    await write(1, 2, [
      eaten("f", plan.body.items, "m"),
      drink("d", { ml: 1 }),
    ]),
    1,
  );
  const edited = { ...porridge, body: { ...porridge.body, items: [milk] } };
  assert.equal(await write(1, 3, [edited as Rec]), 1);
  assert.equal(
    await write(1, 3, [edited as Rec]),
    0,
    "A stale save is refused",
  );
  const stored = await read(1);
  assert.deepEqual(
    stored.find((r) => r.id === "m"),
    plan,
  );
  assert.deepEqual(await read(2), []);
  // Another account can neither plan this recipe nor log this meal.
  await assert.rejects(write(2, 0, [plan]));
  await assert.rejects(write(2, 0, [eaten("f", [oats], "m")]));
  const clip = "file:00000000-0000-4000-8000-000000000000";
  const refs = refsOf([
    { ...porridge, body: { ...porridge.body, clip } } as Rec,
  ]);
  assert.equal(
    (await db.query(missingRefs, [JSON.stringify(refs), 2])).rows.length,
    1,
  );
  await db.close();
});
