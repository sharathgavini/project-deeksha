import assert from "node:assert/strict";
import { test } from "node:test";
import type { Rec } from "../../src/contracts/records.ts";
import type { PlanStep } from "../../src/contracts/routines.ts";
import { block } from "../fixtures/plan.ts";
import { on, openApp } from "../helpers/app.ts";

const step = (
  key: string,
  title: string,
  demo: PlanStep["demo"],
  load: number | null,
): PlanStep => ({
  key,
  item: "x" + key,
  title,
  amount: "each side",
  minutes: null,
  instructions: "",
  link: "",
  category: "Rehab",
  demo,
  equipment: load ? "1 kg dumbbell" : "",
  target: { sets: 1, reps: 3, seconds: 10, rest: null, load, unit: "kg" },
});
const plan: Rec<"plan"> = {
  kind: "plan",
  id: "p",
  parent: null,
  archived: false,
  body: {
    entry: "rehab",
    day: on(1),
    title: "Daily rehab",
    objective: "",
    category: "Rehab",
    steps: [
      step("1", "Weighted wrist extensor lowering", "move:wristLowering", 1),
      step("2", "Weighted wrist flexor stretch", "move:wristLowering", 1),
      step("3", "Wrist extensor stretch", "move:wristStretch", null),
      step("4", "Wrist flexor stretch", "move:wristStretch", null),
    ],
  },
};

const library = plan.body.steps.map(({ item, title }): Rec<"library"> => ({
  ...{ kind: "library", id: item, parent: null, archived: false },
  body: {
    ...{ title, instructions: "", link: "", amount: "", minutes: null },
    category: "Rehab",
  },
}));

for (const width of [320, 393])
  test(`a block of another day reads at a glance at ${width}`, async (t) => {
    const app = await openApp(t, {
      width,
      touch: true,
      items: [block("rehab", "Rehab as prescribed", on(1), "20:30")],
      records: [...library, plan],
    });
    const { page, button, navigate, snapshot } = app;
    await navigate("Planner");
    await page
      .getByRole("button", { name: /^Rehab as prescribed/ })
      .last()
      .click();
    const drawer = page.getByRole("dialog", { name: "Rehab as prescribed" });
    await drawer.getByRole("button", { name: /^Add to today/ }).waitFor();
    // Every name fits in its button.
    const tight = () =>
      drawer
        .locator(".blockActions button")
        .evaluateAll((all) =>
          all
            .filter((b) => b.scrollWidth > b.clientWidth)
            .map((b) => b.textContent),
        );
    assert.deepEqual(await tight(), []);
    const first = drawer.getByRole("listitem").first();
    assert.equal(await first.locator(".stepFigures > span").count(), 3);
    assert.equal(
      await first.locator(".stepRest").textContent(),
      "Each side · dumbbell",
    );
    assert.deepEqual(
      await drawer
        .locator(".wristIcon")
        .evaluateAll((all) =>
          all.map((svg) =>
            [...svg.querySelectorAll("text")]
              .map((t) => t.textContent)
              .join(" "),
          ),
        ),
      ["Palm down", "Palm up", "Fingers down", "Fingers up"],
    );
    await snapshot("step-figures-" + width);
    await button("Start routine").click();
    await drawer.locator(".stepFigures.large").waitFor();
    await snapshot("step-figures-run-" + width);
    await button("Cancel").click();
    await button("Mark block done").click();
    await button("Mark block pending").waitFor();
    assert.deepEqual(await tight(), []);
  });
