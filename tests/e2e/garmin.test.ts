import test from "node:test";
import assert from "node:assert/strict";
import { openApp, today } from "../helpers/app.ts";
import { saveGarmin } from "../../src/garmin.ts";
import { queryOf } from "../helpers/database.ts";

test("Recovery shows only imported summaries and can navigate to an empty week on a phone", async (t) => {
  const { server, name, page, navigate, button } = await openApp(t, {
    width: 375,
    touch: true,
  });
  const q = queryOf(server.db);
  const [owner] = await q<{ id: number }>(
    "SELECT id FROM users WHERE name=$1",
    [name],
  );
  await saveGarmin(q, String(owner.id), name, {
    days: [
      {
        date: today,
        resting_hr: 52,
        training_readiness: 72,
        hrv: { last_night_avg: 46 },
      },
    ],
    activities: [
      { id: 1, type: "cycling", distance_meters: 15050, date: today },
    ],
  });
  await navigate("Health");
  const box = async (name: string) => (await button(name).boundingBox())!;
  await button("Recovery").waitFor();
  assert.equal((await box("Overview")).y, (await box("Recovery")).y);
  await button("Recovery").click();
  await page.getByText(/Readiness 72/).waitFor();
  await page.getByText(/15.05 km/).waitFor();
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
    true,
  );
  const prev = await box("Previous week"),
    next = await box("Next week");
  assert.equal(prev.y, next.y);
  assert.ok(prev.width >= 44 && next.x - prev.x > 200);
  assert.ok(await button("Next week").isDisabled());
  await button("Previous week").click();
  await page.getByText(/No Garmin imports/).waitFor();
  await button("Next week").click();
  await page.getByText(/Readiness 72/).waitFor();
});
