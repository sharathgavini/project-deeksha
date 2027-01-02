import assert from "node:assert/strict";
import { test } from "node:test";
import { openApp, today } from "../helpers/app.ts";
import { routine } from "../../web/features/planner/schedule.ts";

test("a dated plan is logged from Today and outlives its routine", async (t) => {
  const { page, button, agenda, navigate, snapshot } = await openApp(t, {
    width: 375,
    items: routine(today, "Normal"),
  });
  const save = button("Save");
  const routines = page.getByRole("dialog", { name: "Routines" });
  await navigate("Planner");
  await button("Templates").click();
  await button("Routines").click();
  await button("+ New routine").click();
  await routines.getByLabel("Routine name").fill("Upper body");
  await routines.getByLabel("Objective").fill("Keep sets controlled");
  const steps = routines.getByLabel("Step", { exact: true });
  await steps.fill("Warm up");
  // A name that says nothing about an exercise needs an answer.
  const category = routines.getByLabel("Category");
  assert.equal(await category.inputValue(), "");
  await category.selectOption("Not an exercise");
  await routines.getByLabel("Minutes").fill("10");
  await button("+ Add step").click();
  await steps.nth(1).fill("Seated row");
  assert.equal(await category.nth(1).inputValue(), "Gym");
  await routines.getByText("Suggested match").waitFor();
  await button("Use animation: Seated or cable row").click();
  await routines.getByText("Selected").waitFor();
  await routines.getByLabel("Quantity").nth(1).fill("3 × 10");
  await snapshot("routine-form");
  await button("Save").click();
  await button("Edit item: Seated row").click();
  await routines.getByLabel("Instructions").fill("Pause at the top");
  await button("Save").click();
  await button("Edit item: Seated row").waitFor();
  await snapshot("routines");
  await page.keyboard.press("Escape");
  await navigate("Today");
  const gymRow = agenda
    .getByRole("article")
    .filter({ hasText: "Gym with wife" });
  const openGym = gymRow.getByRole("button", { name: /^Gym with wife/ });
  await openGym.click();
  const gym = page.getByRole("dialog", { name: "Gym with wife" });
  await gym.getByLabel("Routine").selectOption("Upper body");
  await button("Attach routine").click();
  await gym.getByText("Keep sets controlled").waitFor();
  await button("Step done: Warm up").click();
  await gym.getByText(/1 of 2 steps/).waitFor();
  await button("Log step: Seated row").click();
  await gym.getByLabel(/^Actual/).fill("2 of 3 sets");
  await page.route("**/track", (route) => route.fulfill({ status: 503 }), {
    times: 1,
  });
  await button("Save").click();
  await gym.getByText(/Save failed/).waitFor();
  await button("Save").click();
  await gym.getByText("Partly done · 2 of 3 sets").waitFor();
  // A small loop follows the exercise title. Other steps have none.
  const icon = gym.locator("li a svg");
  const rowStep = gym.getByRole("listitem").filter({ hasText: "Seated row" });
  const motion = () =>
    icon.evaluate(
      (el) =>
        el.getAnimations({ subtree: true }).filter((a) => {
          const { iterations } = a.effect!.getTiming();
          return a.playState === "running" && iterations === Infinity;
        }).length,
    );
  assert.equal(await icon.count(), 1);
  const heading = (await rowStep.locator("b").boundingBox())!;
  const drawn = (await rowStep.locator("a svg").boundingBox())!;
  const plain = (await gym
    .getByRole("listitem")
    .filter({ hasText: "Warm up" })
    .locator("b")
    .boundingBox())!;
  assert(drawn.x > heading.x && drawn.x + drawn.width < 375);
  assert(Math.abs(heading.height - plain.height) <= 1);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  assert((await motion()) > 0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  assert.equal(await motion(), 0);
  await page.emulateMedia({ reducedMotion: null });
  await snapshot("block");
  await page.keyboard.press("Escape");
  // The sheet goes down first.
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  assert(await openGym.evaluate((el) => document.activeElement === el));
  await gymRow.getByText(/1 of 2 steps, 1 partly done/).waitFor();
  await snapshot("today-progress");
  // Change the source, then move the block. The dated copy stays.
  await page.reload();
  await navigate("Planner");
  await button("Templates").click();
  await button("Routines").click();
  await button("Edit item: Seated row").click();
  await routines.getByLabel("Instructions").fill("Rewritten later");
  await button("Save").click();
  await button("Archive routine: Upper body").click();
  await routines.getByText("Archived (1)").waitFor();
  await page.keyboard.press("Escape");
  const dayInput = page.getByLabel("Day", { exact: true });
  const planned = page
    .getByRole("article")
    .filter({ hasText: "1 of 2 steps, 1 partly done" });
  await planned.getByRole("button", { name: /^Gym with wife/ }).click();
  await button("Edit block").click();
  await page.getByLabel("Date", { exact: true }).fill("2035-04-02");
  await save.click();
  await page.reload();
  await navigate("Planner");
  await dayInput.fill("2035-04-02");
  await page
    .getByRole("heading", { name: /2 Apr 2035/ })
    .first()
    .waitFor();
  await planned.getByRole("button", { name: /^Gym with wife/ }).click();
  await gym.getByText("Partly done · 2 of 3 sets").waitFor();
  assert.equal(await icon.count(), 1);
  // The instructions are where the step is logged.
  await button("Log step: Seated row").click();
  await gym.getByText("Pause at the top").waitFor();
  assert.equal(await gym.getByText("Rewritten later").count(), 0);
  await page.keyboard.press("Escape");
});
