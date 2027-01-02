import assert from "node:assert/strict";
import { test } from "node:test";
import { openApp, today, unfold } from "../helpers/app.ts";
import type { Rec } from "../../src/contracts/records.ts";
import { block } from "../fixtures/plan.ts";

test("an exercise added to a Gym block brings its animation along", async (t) => {
  const app = await openApp(t, { width: 375, touch: true });
  const { page, button, agenda, navigate, snapshot, recordsOf } = app;
  await navigate("Planner");
  await button("+ New entry").click();
  await page.getByLabel("Title", { exact: true }).fill("Upper body");
  await page.getByLabel("Entry type").selectOption("Time block");
  await page.getByLabel("Date", { exact: true }).fill(today);
  await page.getByLabel("From", { exact: true }).fill("23:00");
  await page.getByLabel("To", { exact: true }).fill("23:45");
  await page.getByRole("combobox", { name: "Area" }).selectOption("Health");
  await page.getByLabel("Workout type").selectOption("Gym");
  const exercise = (n: number) =>
    page.getByRole("group", { name: `Exercise ${n}` });
  const add = async (n: number, title: string) => {
    await button("+ Add exercise").click();
    await exercise(n).getByLabel("Exercise", { exact: true }).fill(title);
  };
  const demo = (n: number) =>
    exercise(n).getByRole("group", { name: "Demonstration" });
  await add(1, "Bench press");
  await demo(1).getByText("Selected").waitFor();
  await demo(1).locator('[data-demo="move:benchPress"] svg').waitFor();
  await snapshot("workout-demo-form");
  assert.deepEqual(await app.smallTargets(".workout :is(button, a)"), []);
  // A variation is offered, and another name has the selector and a search.
  await add(2, "Incline bench press");
  await demo(2).getByText("Suggested match").waitFor();
  await button("Use animation: Bench or floor press").click();
  await demo(2).getByText("Selected").waitFor();
  await add(3, "Sled shove");
  await demo(3).getByText("No match for this name").waitFor();
  await demo(3).getByRole("button", { name: "Choose" }).click();
  await demo(3).getByLabel("Search demonstrations").fill("carry");
  await demo(3)
    .getByRole("button", { name: /^Loaded carry/ })
    .click();
  await add(4, "Reverse lunge");
  await demo(4).getByText("Suggested match").waitFor();
  // A choice does not stay behind for another name.
  await add(5, "Squat");
  await demo(5).getByRole("button", { name: "Change" }).click();
  await demo(5).getByRole("button", { name: /^Dip/ }).click();
  await exercise(5).getByLabel("Exercise", { exact: true }).fill("Plank");
  await demo(5).locator('.demoNow [data-demo="move:plank"]').waitFor();
  await button("Save").click();
  await page.getByText(/Gym · 0 of 5 steps/).waitFor();
  await page.reload();
  const drawer = page.getByRole("dialog", { name: "Upper body" });
  const shown = () =>
    drawer
      .locator("li [data-demo]")
      .evaluateAll((all) => all.map((el) => el.getAttribute("data-demo")));
  const expected = ["benchPress", "benchPress", "carry", "plank"].map(
    (m) => "move:" + m,
  );
  for (const view of ["Planner", "Today"] as const) {
    await navigate(view);
    await agenda
      .getByRole("button", { name: /^Upper body/ })
      .first()
      .click();
    await drawer.getByText("Reverse lunge").waitFor();
    assert.deepEqual(await shown(), expected);
    // The one that nobody confirmed can still be looked up.
    await drawer
      .getByRole("link", { name: "Search YouTube: Reverse lunge" })
      .waitFor();
    if (view === "Planner") await page.keyboard.press("Escape");
  }
  await snapshot("workout-demo-details");
  await drawer.getByRole("button", { name: "Start routine" }).click();
  await drawer.locator('.runStage [data-demo="move:benchPress"]').waitFor();
  assert.equal((await recordsOf("plan")).length, 1);
});

test("a Rehab workout from before shows its animation without a change", async (t) => {
  const step = (key: string, title: string) => ({
    ...{ key, item: "item" + key, title, amount: "", minutes: null },
    ...{ instructions: "", link: "", demo: "" as const },
    category: "Rehab" as const,
  });
  const steps = [step("1", "Glute bridge"), step("2", "Towel scrunch")];
  const records: Rec[] = [
    ...steps.map((s): Rec<"library"> => ({
      ...{ kind: "library", id: s.item, parent: null, archived: false },
      body: {
        ...{ title: s.title, instructions: "", link: "", amount: "" },
        ...{ minutes: null, category: "Rehab" },
      },
    })),
    {
      ...{ kind: "plan", id: crypto.randomUUID(), parent: null },
      archived: false,
      body: {
        ...{ entry: "rehab", day: today, title: "Rehab", objective: "" },
        ...{ steps, category: "Rehab" },
      },
    },
  ];
  const app = await openApp(t, {
    ...{ width: 375, touch: true, records },
    items: [block("rehab", "Rehab", today, "23:00")],
  });
  const { page, button, agenda, recordsOf } = app;
  const before = await recordsOf("plan");
  await agenda
    .getByRole("button", { name: /^Rehab/ })
    .first()
    .click();
  const drawer = page.getByRole("dialog", { name: "Rehab" });
  await drawer.locator('li [data-demo="move:bridge"] svg').waitFor();
  assert.equal(await drawer.locator("li [data-demo]").count(), 1);
  assert.deepEqual(await recordsOf("plan"), before);
  // Reduced motion shows the figure and nothing to pause.
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await unfold(page, "More actions");
  await button("Pause animations").waitFor();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await button("Pause animations").waitFor({ state: "detached" });
  await drawer.locator('li [data-demo="move:bridge"] svg').waitFor();
  await unfold(page, "More actions");
  await button("Edit workout").click();
  const second = page.getByRole("group", { name: "Exercise 2" });
  await second.locator("summary").first().click();
  await second.getByRole("button", { name: "Choose" }).click();
  await second.getByLabel("Search demonstrations").fill("ankle");
  await second.getByRole("button", { name: /^Ankle pump/ }).click();
  await button("Save").click();
  await unfold(page, "More actions");
  await button("Edit workout").waitFor();
  await drawer.locator('li [data-demo="move:anklePump"]').waitFor();
  assert.equal(await drawer.locator("li [data-demo]").count(), 2);
});
