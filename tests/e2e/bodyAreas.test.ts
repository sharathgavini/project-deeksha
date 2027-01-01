import assert from "node:assert/strict";
import { test } from "node:test";
import type { BodyArea, Demo } from "../../src/contracts/exercises.ts";
import type { Rec } from "../../src/contracts/records.ts";
import { block } from "../fixtures/plan.ts";
import { on, openApp, today } from "../helpers/app.ts";

const exercise = (
  id: string,
  title: string,
  demo: Demo,
  bodyArea?: BodyArea,
  category: "Gym" | "Rehab" = "Rehab",
): Rec<"library"> => ({
  ...{ kind: "library", id, parent: null, archived: false },
  body: {
    ...{ title, instructions: "Slowly.", link: "", amount: "2 × 10" },
    ...{ minutes: null, category, demo },
    ...(bodyArea && { bodyArea }),
  },
});
const routineOf = (
  id: string,
  title: string,
  items: Rec[],
): Rec<"routine"> => ({
  ...{ kind: "routine", id, parent: null, archived: false },
  body: {
    ...{ title, area: "Health", objective: "" },
    steps: items.map((r) => ({ item: r.id, amount: "", minutes: null })),
  },
});
const rehab = [
  exercise("heel", "Heel drop calf stretch", "move:heelDrop", "Calves"),
  exercise("chin", "Chin tuck", "move:chinTuck", "Neck"),
  exercise("bridge", "Bridge with ball", "move:bridgeBall", "Hips and glutes"),
  exercise("ramp", "Ramp calf stretch", "move:rampCalfLean", "Calves"),
  exercise("plain", "Breathe out", ""),
];
const gym = [
  exercise("squat", "Squat", "move:squat", "Knees and quads", "Gym"),
  exercise("row", "Row", "move:row", "Shoulders", "Gym"),
];
const records: Rec[] = [
  ...rehab,
  ...gym,
  routineOf("all-areas", "All areas", rehab),
  routineOf("gym-day", "Gym day", gym),
];

test("a phone attaches every area of a Rehab routine, then only two", async (t) => {
  const app = await openApp(t, {
    ...{ width: 375, touch: true, records },
    items: [
      block("full", "Rehab full", today, "22:00"),
      block("short", "Rehab short", today, "23:00"),
      block("later", "Rehab later", on(1), "22:00"),
      block("gym", "Gym", today, "21:00"),
    ],
  });
  const { page, agenda, recordsOf, snapshot, button } = app;
  const openBlock = async (title: string) => {
    await agenda
      .getByRole("button", { name: new RegExp("^" + title) })
      .first()
      .click();
    return page.getByRole("dialog", { name: title });
  };
  const chips = (at: ReturnType<typeof page.getByRole>) =>
    at.getByRole("group", { name: "Body areas" });
  const shown = async (title: string, moves: string[]) => {
    const at = page.getByRole("dialog", { name: title });
    await at.locator(`li [data-demo="move:${moves[0]}"] svg`).waitFor();
    assert.deepEqual(
      await at
        .locator("li [data-demo]")
        .evaluateAll((all) => all.map((el) => el.getAttribute("data-demo"))),
      moves.map((m) => "move:" + m),
    );
    return at;
  };

  const full = await openBlock("Rehab full");
  await full.getByLabel("Routine").selectOption("All areas");
  const offered = chips(full).getByRole("button");
  assert.deepEqual(await offered.allInnerTexts(), [
    ...["Neck 1", "Hips and glutes 1", "Calves 2", "Other 1"],
  ]);
  assert.deepEqual(
    await offered.evaluateAll((all) =>
      all.map((el) => el.getAttribute("aria-pressed")),
    ),
    ["true", "true", "true", "true"],
  );
  await chips(full).getByText("5 exercises · about 12 min").waitFor();
  assert.deepEqual(await app.smallTargets(".areaPick button"), []);
  await button("Attach routine").click();
  await full.getByText("Breathe out").waitFor();
  await shown("Rehab full", [
    ...["heelDrop", "chinTuck", "bridgeBall", "rampCalfLean"],
  ]);
  await page.keyboard.press("Escape");

  const short = await openBlock("Rehab short");
  await short.getByLabel("Routine").selectOption("All areas");
  const chip = (name: RegExp) => chips(short).getByRole("button", { name });
  await chip(/^Other/).click();
  // The keyboard works as well.
  await chip(/^Hips/).focus();
  await page.keyboard.press("Space");
  await chips(short).getByText("3 exercises · about 7 min").waitFor();
  await snapshot("body-areas");
  // One area always stays on.
  await chip(/^Neck/).click();
  await chip(/^Calves/).focus();
  await page.keyboard.press("Space");
  await chips(short).getByText("One area stays on").waitFor();
  assert.equal(await chip(/^Calves/).getAttribute("aria-pressed"), "true");
  await chip(/^Neck/).click();
  await button("Attach routine").click();
  await short.getByText("Chin tuck").waitFor();
  await page.reload();
  await openBlock("Rehab short");
  await shown("Rehab short", ["heelDrop", "chinTuck", "rampCalfLean"]);
  await page.keyboard.press("Escape");
  await openBlock("Rehab full");
  await shown("Rehab full", [
    ...["heelDrop", "chinTuck", "bridgeBall", "rampCalfLean"],
  ]);
  await page.keyboard.press("Escape");

  // A Gym routine has no areas to choose.
  const other = await openBlock("Gym");
  await other.getByLabel("Routine").selectOption("Gym day");
  assert.equal(await chips(other).count(), 0);

  const plans = await recordsOf("plan");
  assert.deepEqual(
    plans.map((p) => [p.body.entry, p.body.steps.length]).sort(),
    [
      ["full", 5],
      ["short", 3],
    ],
  );
  const step = plans.find((p) => p.body.entry === "short")!.body.steps[0];
  assert.equal(step.amount, "2 × 10");
  assert.equal(step.instructions, "Slowly.");
  const [routine] = (await recordsOf("routine")).filter(
    (r) => r.id === "all-areas",
  );
  assert.equal(routine.body.steps.length, 5);
});

test("the block editor offers the areas, and the library sets one", async (t) => {
  const app = await openApp(t, {
    ...{ width: 375, touch: true, records },
    items: [block("short", "Rehab short", today, "23:00")],
  });
  const { page, agenda, drawer, button, navigate, recordsOf } = app;
  await navigate("Planner");
  await agenda
    .getByRole("button", { name: /^Rehab short/ })
    .first()
    .click();
  await drawer.getByRole("button", { name: "Edit block" }).click();
  await page.getByLabel("Workout type").selectOption("Rehab");
  await page.getByLabel("Saved routine").selectOption("All areas");
  const areas = page.getByRole("group", { name: "Body areas" });
  await areas.getByRole("button", { name: /^Calves/ }).click();
  await areas.getByRole("button", { name: /^Other/ }).click();
  await areas.getByText("2 exercises · about 5 min").waitFor();
  await app.snapshot("body-areas-editor");
  await button("Use routine").click();
  await page.getByRole("group", { name: "Exercise 2" }).waitFor();
  await button("Save").click();
  await page.getByText(/All areas · 0 of 2 steps/).waitFor();
  const [plan] = await recordsOf("plan");
  assert.deepEqual(
    plan.body.steps.map((s) => [s.title, s.bodyArea]),
    [
      ["Chin tuck", "Neck"],
      ["Bridge with ball", "Hips and glutes"],
    ],
  );

  await button(/^Templates/).click();
  await button("Routines").click();
  await button("Edit item: Breathe out").click();
  await page.getByLabel("Body area").selectOption("Back and core");
  await button("Save").click();
  await button("Edit item: Breathe out").waitFor();
  const saved = (await recordsOf("library")).find((r) => r.id === "plain");
  assert.equal(saved?.body.bodyArea, "Back and core");
});
