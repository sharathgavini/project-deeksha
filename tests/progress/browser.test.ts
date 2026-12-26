import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { browserTest, launchBrowser } from "../support/browser.ts";
import { password, startServer } from "../support/server.ts";
import { day } from "../../web/plan.ts";
import { monday, shift } from "../../web/week.ts";

// Runs alone, with its own server and account.
test(
  "Progress in the browser: four views, a goal, a reflection and the export",
  browserTest,
  async () => {
    const today = day();
    const server = await startServer(3102);
    const browser = await launchBrowser().catch((problem) => {
      server.stop();
      throw problem;
    });
    try {
      const cookie = await server.join("progress");
      const checkin = (date: string, kg: number) => ({
        kind: "checkin",
        id: "checkin-" + date,
        parent: null,
        archived: false,
        body: { day: date, kg, life: null, foodComplete: false, dayType: "" },
      });
      const ride = (date: string, km: number) => ({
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
      const saved = await server.call(
        "track",
        {
          rev: 0,
          changes: [
            checkin(today, 78.4),
            checkin(shift(today, -7), 79.4),
            ride(today, 20),
            ride(shift(today, -7), 30),
          ],
        },
        cookie,
      );
      assert.equal(saved.status, 200);

      const page = await browser.newPage({
        viewport: { width: 1320, height: 900 },
      });
      // Midnight during the run must not change which week is shown.
      await page.clock.setFixedTime(new Date(today + "T12:00:00+05:30"));
      const pageErrors: Error[] = [];
      page.on("pageerror", (problem) => pageErrors.push(problem));
      page.setDefaultTimeout(8000);
      const press = (name: string) =>
        page.getByRole("button", { name, exact: true }).click();
      const openProgress = async () => {
        await page.goto(server.origin);
        await press("Progress");
        await page.getByText("Body weight").first().waitFor();
      };
      await page.goto(server.origin);
      await page.getByLabel("Username").fill("progress");
      await page.getByLabel(/Password/).fill(password);
      await press("Sign in");
      await page.getByRole("region", { name: "Agenda" }).waitFor();
      await openProgress();

      // Overview shows this week against the same days of the last one.
      const row = (name: string) =>
        page.locator("button.pg-row", { hasText: name }).innerText();
      assert.match(await row("Body weight"), /78\.4 kg\s+−1 kg/);
      assert.match(await row("Cycling"), /20 km\s+−10 km/);
      assert.match(await row("Sleep"), /—/);

      // A goal counts from its start, also when lower is better.
      const drawer = page.getByRole("dialog");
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
      await openProgress();
      await press("Review");
      await page.getByText("Ride on Tuesday.").waitFor();

      const downloading = page.waitForEvent("download");
      await press("Export week");
      const download = await downloading;
      const week = monday(today);
      assert.equal(download.suggestedFilename(), `progress-${week}.json`);
      const exported = JSON.parse(
        await readFile((await download.path())!, "utf8"),
      );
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
            const fits = () =>
              document.documentElement.scrollWidth <= innerWidth;
            assert(await page.evaluate(fits), `${view} ${theme} ${width}`);
          }
        }
      assert.deepEqual(pageErrors, []);
    } finally {
      await browser.close();
      server.stop();
    }
  },
);
