import { test } from "node:test";
import assert from "node:assert/strict";
import { openApp, today } from "../helpers/app.ts";
import { shift } from "../../web/shared/dates.ts";
test("Body compares across a skipped week and schedules check-ins", async (t) => {
  const { page, button, navigate, drawer } = await openApp(t, {
    records: [
      {
        kind: "checkin",
        id: "checkin-" + shift(today, -14),
        archived: false,
        parent: null,
        body: {
          day: shift(today, -14),
          kg: 80,
          life: null,
          dayType: "",
          foodComplete: false,
        },
      },
    ],
  });
  await navigate("Progress");
  await button("+ Daily check-in").click();
  await drawer.getByLabel("Weight (kg)").fill("78");
  await drawer.getByLabel("Tape unit").selectOption("in");
  await drawer.getByLabel("Waist").fill("30");
  await drawer.getByRole("button", { name: "Save", exact: true }).click();
  await drawer.waitFor({ state: "hidden" });
  await button("Body").click();
  await page
    .getByRole("table", { name: "Measurement changes" })
    .getByText("−2 kg", { exact: true })
    .waitFor();
  assert.match(
    await page.getByRole("table", { name: "Measurement changes" }).innerText(),
    /76.2 cm/,
  );
  await button("Edit baseline").click();
  await drawer.getByLabel("Waist").fill("80");
  await drawer.getByRole("button", { name: "Save", exact: true }).click();
  await drawer.waitFor({ state: "hidden" });
  await page.getByText("−3.8 cm", { exact: true }).waitFor();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByText("Body view", { exact: true }).click();
  assert.equal(await button("Play").count(), 0);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await button("Play").click();
  await button("Pause").click();
  await page.getByText(/Eight-week trend/).click();
  assert.match(
    await page.getByRole("table", { name: "Weekly trend" }).innerText(),
    /Missing/,
  );
  await page.getByText("Schedule weekly check-ins").click();
  await button("Schedule blocks").click();
  await page.getByText("4 blocks scheduled").waitFor();
});
