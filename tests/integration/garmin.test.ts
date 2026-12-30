import test from "node:test";
import assert from "node:assert/strict";
import { startServer } from "../helpers/server.ts";
import { saveGarmin } from "../../src/health/garmin.ts";
import { context } from "../../src/planning/weekly/context.ts";
import { queryOf } from "../helpers/database.ts";
test("Garmin dates are private, retry safe, and cannot overwrite manual records", async (t) => {
  const s = await startServer();
  t.after(s.stop);
  const a = await s.join("rider"),
    b = await s.join("partner");
  const q = queryOf(s.db);
  const day = "2026-03-18";
  const packet = {
    days: [
      {
        date: day,
        sleep: { sleep_duration_seconds: 25800, sleep_score: 83 },
        hrv: { last_night_avg: 48 },
        body_battery: { body_battery_high: 88 },
        avg_stress: 0,
        training_readiness: 62,
        resting_hr: 53,
      },
    ],
    activities: [
      {
        id: 9,
        date: day,
        type: "cycling",
        distance_meters: 13500,
        duration_seconds: 3600,
      },
    ],
  };
  await assert.rejects(saveGarmin(q, "1", "partner", packet));
  await saveGarmin(q, "1", "rider", packet);
  await saveGarmin(q, "1", "rider", packet);
  const read = async (cookie: string) =>
    (await s.call("garmin", { end: day }, cookie)).json();
  const { days } = await read(a);
  assert.equal(days.length, 1);
  assert.equal(days[0].sleepMinutes, 430);
  assert.equal(days[0].stress, 0);
  assert.equal(days[0].battery, 88);
  assert.equal(days[0].hrv, 48);
  assert.equal(days[0].recoveryHours, null);
  assert.equal(days[0].activities[0].km, 13.5);
  assert.deepEqual((await read(b)).days, []);
  assert.equal((await s.call("garmin", { owner: 1, end: day }, b)).status, 400);
  assert.equal(
    (await context(q, "1", "get_recovery_summary", "2026-03-16")).garmin,
    true,
  );
  assert.equal(
    (await context(q, "2", "get_recovery_summary", "2026-03-16")).garmin,
    false,
  );
  assert.equal(
    (await s.db.query("select * from records where kind in ('ride','sleep')"))
      .rows.length,
    0,
  );
  await assert.rejects(
    saveGarmin(q, "1", "rider", { ...packet, days: [{ date: "bad" }] }),
  );
  await saveGarmin(q, "1", "rider", {
    ...packet,
    days: [{ date: day, resting_hr: 49 }],
    activities: [],
  });
  const updated = (await read(a)).days[0];
  assert.equal(updated.restingHr, 49);
  assert.equal(updated.sleepMinutes, 430);
  assert.equal(updated.activities.length, 1);
});
