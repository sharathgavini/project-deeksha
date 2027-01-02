import assert from "node:assert/strict";
import { test } from "node:test";
import { on, openApp, today, unfold } from "../helpers/app.ts";
import type { Rec } from "../../src/contracts/records.ts";
import { planFrom } from "../../web/features/agenda/routines.ts";
import { block } from "../fixtures/plan.ts";

test("a gym workout is set up in a new Planner entry and changed later", async (t) => {
  const app = await openApp(t, { width: 375, touch: true });
  const { page, button, navigate, snapshot, recordsOf, itemsOf } = app;
  await navigate("Planner");
  await button("+ New entry").click();
  await page.getByLabel("Title", { exact: true }).fill("Upper body");
  const type = page.getByLabel("Workout type");
  assert.equal(await type.count(), 0);
  await page.getByLabel("Entry type").selectOption("Time block");
  await page.getByLabel("From", { exact: true }).fill("18:00");
  await page.getByLabel("To", { exact: true }).fill("18:45");
  // Only an entry for Health shows it at once.
  assert.equal(await type.count(), 0);
  await unfold(page, "More options");
  await button("+ Add a workout").click();
  await type.selectOption("Gym");
  assert.equal(
    await page.getByRole("combobox", { name: "Area" }).inputValue(),
    "Health",
  );
  await page.getByLabel("Workout name").fill("Push");
  await button("+ Add exercise").click();
  const first = page.getByRole("group", { name: "Exercise 1" });
  await first.getByLabel("Exercise", { exact: true }).fill("Bench press");
  await first.getByLabel("Sets").fill("3");
  await first.getByLabel("Reps").fill("8");
  await first.getByLabel("Load").fill("40");
  await snapshot("workout-new-entry");
  assert.deepEqual(await app.smallTargets(".workout button"), []);
  // Nothing lands when the save fails, and the same form saves once.
  await page.route("**/save", (route) => route.fulfill({ status: 503 }), {
    times: 1,
  });
  await button("Save").click();
  await page.getByText(/Save failed/).waitFor();
  assert.deepEqual(await itemsOf(), []);
  await button("Save").click();
  await page.getByText(/Push · 0 of 1 step/).waitFor();
  const [plan, ...rest] = await recordsOf("plan");
  assert.equal(rest.length, 0);
  assert.equal(plan.parent, null);
  assert.deepEqual(await recordsOf("routine"), []);

  await page.reload();
  const row = page.getByRole("button", { name: /^Upper body/ });
  const drawer = page.getByRole("dialog", { name: "Upper body" });
  await page
    .getByText(/Push · 0 of 1 step/)
    .first()
    .waitFor();
  await row.last().click();
  await drawer.getByText("3 × 8", { exact: true }).waitFor();
  await drawer.getByText("40 kg", { exact: true }).waitFor();
  // Leaving the editor changes nothing.
  await button("Edit block").click();
  await snapshot("workout-edit-block");
  await page.getByLabel("Workout name").fill("Pull");
  await button("Cancel").click();
  await button("Discard").click();
  assert.deepEqual(await recordsOf("plan"), [plan]);
  await navigate("Planner");
  await row.last().click();
  await button("Edit block").click();
  assert.equal(await page.getByLabel("Workout name").inputValue(), "Push");
  await type.selectOption("None");
  await button("Save").click();
  await page.getByText(/Push · 0 of 1 step/).waitFor({ state: "detached" });
  assert.deepEqual(
    (await recordsOf("plan")).map((p) => p.archived),
    [true],
  );
});

test("a rehab session is made, logged, reordered and cleared in its block", async (t) => {
  const app = await openApp(t, {
    width: 375,
    touch: true,
    items: [
      block("rehab", "Rehab", today, "09:00"),
      block("next", "Rehab", on(1), "09:00"),
    ],
  });
  const { page, button, agenda, navigate, snapshot, recordsOf } = app;
  const open = () =>
    agenda
      .getByRole("button", { name: /^Rehab/ })
      .first()
      .click();
  const drawer = page.getByRole("dialog", { name: "Rehab" });
  await open();
  await button("Create workout").click();
  assert.equal(await drawer.getByLabel("Workout type").inputValue(), "Rehab");
  const exercise = (n: number) =>
    drawer.getByRole("group", { name: `Exercise ${n}` });
  await button("+ Add exercise").click();
  await exercise(1).getByLabel("Exercise", { exact: true }).fill("Test hold");
  await exercise(1).getByLabel("Sets").fill("3");
  await exercise(1).getByLabel("Hold (s)").fill("20");
  await exercise(1).getByLabel("Rest (s)").fill("30");
  await exercise(1).getByLabel("Prescribed instructions").fill("Stay easy");
  await button("+ Add exercise").click();
  await exercise(2).getByLabel("Exercise", { exact: true }).fill("Test bend");
  await drawer.getByLabel("Also save as a routine").check();
  await snapshot("workout-rehab-form");
  await button("Save").click();
  await drawer.getByText("3 × 20 s", { exact: true }).waitFor();
  await drawer.getByText("30 s", { exact: true }).waitFor();
  assert.equal((await recordsOf("routine")).length, 1);

  // Logging starts from the target, which stays apart from what was done.
  await button("Log step: Test hold").click();
  await drawer.getByText("Stay easy").waitFor();
  await button("Fill as planned").click();
  await drawer.getByLabel("Set 1 Hold (s)").fill("15");
  await drawer.getByLabel("State").selectOption("Done");
  await button("Save").click();
  await drawer.getByText("3 × 20 s", { exact: true }).waitFor();
  await drawer.getByText("30 s", { exact: true }).waitFor();
  await drawer.getByText(/1 of 2 steps/).waitFor();
  await page.keyboard.press("Escape");

  await navigate("Planner");
  await open();
  await unfold(page, "More actions");
  await button("Edit workout").click();
  await exercise(1)
    .getByText(/Logged/)
    .waitFor();
  assert.equal(await button("Remove exercise 1").count(), 0);
  await button("Reorder exercise 2").press("ArrowUp");
  await button("Save").click();
  await drawer.getByRole("listitem").first().getByText("Test bend").waitFor();
  await drawer.getByText(/1 of 2 steps/).waitFor();
  assert.equal((await recordsOf("routine"))[0].body.steps.length, 2);

  await unfold(page, "More actions");
  await button("Edit workout").click();
  await button("Clear workout").click();
  await drawer.getByText("Earlier plans (1)").click();
  await drawer.getByText(/Test hold · 3 × 20 s · rest 30 s · Done/).waitFor();
  assert.equal((await recordsOf("progress"))[0].archived, false);
  // The routine is there for the other day, by one tap or as a start.
  await drawer.getByLabel("Routine").waitFor();
  await button("Create workout").click();
  await drawer.getByLabel("Saved routine").selectOption("Rehab");
  await button("Use routine").click();
  assert.equal(
    await exercise(1).getByLabel("Exercise", { exact: true }).inputValue(),
    "Test hold",
  );
});

test("a saved routine is changed for one occurrence on a desktop", async (t) => {
  const squat: Rec<"library"> = {
    kind: "library",
    id: "squat",
    parent: null,
    archived: false,
    body: {
      ...{ title: "Squat", instructions: "Slow", link: "", amount: "" },
      ...{ minutes: null, category: "Gym" as const, demo: "" as const },
    },
  };
  const legs: Rec<"routine"> = {
    kind: "routine",
    id: "legs",
    parent: null,
    archived: false,
    body: {
      ...{ title: "Legs", area: "Health", objective: "" },
      steps: [{ item: "squat", amount: "3 × 10", minutes: null }],
    },
  };
  const items = [
    block("gym", "Gym", on(1), "23:00"),
    block("other", "Gym", on(2), "23:00"),
  ];
  const other = planFrom(legs, [squat], items[1]);
  const app = await openApp(t, { items, records: [squat, legs, other] });
  const { page, button, agenda, navigate, snapshot, recordsOf } = app;
  await navigate("Planner");
  await agenda.getByRole("button", { name: /^Gym/ }).first().click();
  await button("Edit block").click();
  await page.getByLabel("Workout type").selectOption("Gym");
  await page.getByLabel("Saved routine").selectOption("Legs");
  await button("Use routine").click();
  assert.equal(await page.getByLabel("Sets").inputValue(), "3");
  await page.getByLabel("Reps").fill("5");
  await snapshot("workout-desktop");
  // Its day follows the block, which moves in the same write.
  await button("Add to today").click();
  await page.getByText("Gym is on today.").waitFor();
  const plans = await recordsOf("plan");
  const made = plans.find((p) => p.body.entry === "gym")!;
  assert.equal(made.body.day, today);
  assert.equal(made.parent, "legs");
  assert.equal(made.body.steps[0].target?.reps, 5);
  assert.deepEqual(
    plans.find((p) => p.id === other.id),
    other,
  );
  assert.deepEqual(await recordsOf("routine"), [legs]);
  assert.deepEqual(await recordsOf("library"), [squat]);
});
