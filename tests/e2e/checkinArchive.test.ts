import assert from "node:assert/strict";
import { test } from "node:test";
import { openApp, today } from "../helpers/app.ts";
import type { Rec } from "../../src/contracts/records.ts";

const checkin = (date: string, kg: number): Rec => ({
  kind: "checkin",
  id: "checkin-" + date,
  parent: null,
  archived: false,
  body: { day: date, kg, life: null, foodComplete: false, dayType: "" },
});

test("archiving and restoring a daily check-in keeps the readings", async (t) => {
  const { navigate, button, drawer, recordsOf } = await openApp(t, {
    records: [checkin(today, 76)],
  });
  await navigate("Progress");
  await button("+ Daily check-in").click();
  await button("Archive check-in").click();
  await drawer.waitFor({ state: "hidden" });
  assert.equal((await recordsOf("checkin"))[0].archived, true);
  await button("+ Daily check-in").click();
  await button("Restore check-in").click();
  await drawer.waitFor({ state: "hidden" });
  assert.deepEqual(await recordsOf("checkin"), [checkin(today, 76)]);
});
