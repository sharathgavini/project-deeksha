import test from "node:test";
import assert from "node:assert/strict";
import { openApp, today } from "../helpers/app.ts";
import { saveGarmin } from "../../src/health/garmin.ts";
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
        sleep: { sleep_duration_seconds: 29880, sleep_score: 60 },
        avg_stress: 26,
        hrv: { last_night_avg: 46 },
      },
    ],
    activities: [
      { id: 1, type: "cycling", distance_meters: 15050, date: today },
      {
        id: 2,
        type: "strength_training",
        duration_seconds: 4784,
        avg_hr: 94,
        date: today,
      },
    ],
  });
  await navigate("Health");
  const box = async (name: string) => (await button(name).boundingBox())!;
  await button("Recovery").waitFor();
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter(
          (a) =>
            a.effect?.getComputedTiming().iterations !==
            Number.POSITIVE_INFINITY,
        )
        .map((a) => a.finished.catch(() => {})),
    ),
  );
  assert.equal((await box("Overview")).y, (await box("Recovery")).y);
  await button("Recovery").click();
  await page.getByText(/HRV 46/).waitFor();
  await page.getByText(/15.05 km/).waitFor();
  // Labels stand above their values in two straight columns.
  const facts = await page.locator(".recoveryDay dl > div").evaluateAll((all) =>
    all.map((it) => {
      const [label, value] = [...it.children].map((c) =>
        c.getBoundingClientRect(),
      );
      return {
        text: (it as HTMLElement).innerText.replace(/\s*\n\s*/g, ": "),
        x: value.x,
        stacked: value.x === label.x && value.y >= label.bottom,
      };
    }),
  );
  assert.deepEqual(
    facts.map((f) => f.text),
    [
      "Sleep: 8 h 18 min",
      "Sleep score: 60",
      "Overnight HRV: 46 ms",
      "Resting HR: 52 bpm",
      "Average stress: 26",
      "Training readiness: 72",
    ],
  );
  assert.ok(facts.every((f, i) => f.stacked && f.x === facts[i % 2].x));
  await page.getByText("Strength training").waitFor();
  await page.getByText("1 h 20 min · 94 bpm", { exact: true }).waitFor();
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
    true,
  );
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter(
          (a) =>
            a.effect?.getComputedTiming().iterations !==
            Number.POSITIVE_INFINITY,
        )
        .map((a) => a.finished.catch(() => {})),
    ),
  );
  const prev = await box("Previous week"),
    next = await box("Next week");
  assert.equal(prev.y, next.y);
  assert.ok(prev.width >= 44 && next.x - prev.x > 200);
  assert.ok(await button("Next week").isDisabled());
  await button("Previous week").click();
  await page.getByText(/No Garmin imports/).waitFor();
  await button("Next week").click();
  await page.getByText(/HRV 46/).waitFor();
});
