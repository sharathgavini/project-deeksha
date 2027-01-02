import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { monday, shift } from "../../web/shared/dates.ts";
import { openApp, today, unfold } from "../helpers/app.ts";
import type { Rec } from "../../src/contracts/records.ts";

const checkin = (date: string, kg: number): Rec => ({
  kind: "checkin",
  id: "checkin-" + date,
  parent: null,
  archived: false,
  body: { day: date, kg, life: null, foodComplete: false, dayType: "" },
});
const ride = (date: string, km: number): Rec => ({
  kind: "ride",
  id: "ride-" + date,
  parent: null,
  archived: false,
  body: {
    day: date,
    time: "",
    km,
    minutes: null,
    power: null,
    entry: "",
    note: "",
  },
});

test("four views, a goal, a reflection and the export", async (t) => {
  const { page, button, navigate, drawer } = await openApp(t, {
    records: [
      checkin(today, 78.4),
      checkin(shift(today, -7), 79.4),
      ride(today, 20),
      ride(shift(today, -7), 30),
    ],
  });
  const press = (name: string) => button(name).click();
  await navigate("Progress");
  // Overview shows this week against the same days of the last one.
  const row = (name: string) =>
    page.locator("button.pg-row", { hasText: name }).innerText();
  assert.match(await row("Body weight"), /78\.4 kg\s+−1 kg/);
  assert.match(await row("Cycling"), /20 km\s+−10 km/);
  assert.equal(
    await page.locator("button.pg-row", { hasText: "Sleep" }).count(),
    0,
  );
  await unfold(page, "Nothing logged yet");
  await page.locator(".pg-none button", { hasText: "Sleep" }).waitFor();

  // A goal counts from its start, also when lower is better.
  const save = async () => {
    await drawer.getByRole("button", { name: "Save", exact: true }).click();
    await drawer.waitFor({ state: "hidden" });
  };
  await press("+ Set progress goal");
  await drawer.getByLabel("Starting value").fill("85");
  await drawer.getByLabel("Target", { exact: true }).fill("75");
  await save();
  await page.getByText("66% of goal").waitFor();

  await press("Review");
  await press("+ Add reflection");
  await drawer.getByLabel("What would you like").fill("Ride on Tuesday.");
  await save();
  await page.reload();
  await navigate("Progress");
  await press("Review");
  await page.getByText("Ride on Tuesday.").waitFor();

  const downloading = page.waitForEvent("download");
  await press("Export week");
  const download = await downloading;
  const week = monday(today);
  assert.equal(download.suggestedFilename(), `progress-${week}.json`);
  const exported = JSON.parse(await readFile((await download.path())!, "utf8"));
  assert.deepEqual(
    [exported.week, exported.end, exported.reflection],
    [week, today, "Ride on Tuesday."],
  );
  assert.equal(exported.metrics.weight.value, 78.4);
  assert.equal(exported.previous.weight.value, 79.4);
  assert.equal(exported.metrics.sleep.value, null);
  assert.equal(exported.goals.length, 1);
  assert.equal(exported.goals[0].actual, 78.4);

  // Going back a week changes what every view is about.
  await press("Overview");
  await press("Previous progress week");
  assert.match(await row("Body weight"), /79\.4 kg/);
  await press("Next progress week");
  assert.match(await row("Body weight"), /78\.4 kg/);

  for (const theme of ["light", "dark"])
    for (const width of [1320, 375]) {
      await page.setViewportSize({ width, height: 900 });
      await page.evaluate(
        (name) => (document.documentElement.dataset.theme = name),
        theme,
      );
      for (const view of ["Goals", "Patterns", "Review", "Overview"]) {
        await press(view);
        const fits = () => document.documentElement.scrollWidth <= innerWidth;
        assert(await page.evaluate(fits), `${view} ${theme} ${width}`);
      }
    }
});

test("a check-in, a goal and a reflection stay after a reload", async (t) => {
  const { page, button, navigate, drawer, snapshot } = await openApp(t);

  await navigate("Progress");
  await button("+ Daily check-in").click();

  await drawer.getByLabel("Weight (kg)").fill("78.4");
  await drawer.getByRole("button", { name: "Save", exact: true }).click();
  await drawer.waitFor({ state: "hidden" });
  await button("+ Set progress goal").click();
  await drawer.getByLabel("Starting value").fill("85");
  await drawer.getByLabel("Target", { exact: true }).fill("75");
  await drawer.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByText("66% of goal").waitFor();
  await button("Review").click();
  await button("+ Add reflection").click();
  await drawer
    .getByLabel("What would you like")
    .fill("Early study worked well.");
  await drawer.getByRole("button", { name: "Save", exact: true }).click();
  await drawer.waitFor({ state: "hidden" });
  await page.reload();
  await navigate("Progress");
  await button("Review").click();
  await page.getByText("Early study worked well.").waitFor();
  for (const width of [375, 850, 900, 1320]) {
    await page.setViewportSize({ width, height: 900 });
    for (const name of ["Goals", "Patterns", "Review", "Overview"]) {
      await button(name).click();
      await snapshot("progress-" + name + "-" + width);
    }
  }
  await page.setViewportSize({ width: 375, height: 820 });
  await page.locator("button.pg-row").first().click();
  await button("1M").click();
  await button("View records ↗").click();
  await drawer
    .getByText(/78.4 kg/)
    .first()
    .waitFor();
  await button("Close details").click();
});
