import assert from "node:assert/strict";
import { test } from "node:test";
import type { Rec } from "../../src/contracts/records.ts";
import { block } from "../fixtures/plan.ts";
import { on, openApp, unfold } from "../helpers/app.ts";

const exercise: Rec<"library"> = {
  ...{ kind: "library", id: "bridge", parent: null, archived: false },
  body: {
    ...{ title: "Glute bridge", instructions: "", link: "", amount: "" },
    ...{ minutes: 10, category: "Rehab" },
  },
};
const routine = (id: string, title: string): Rec<"routine"> => ({
  ...{ kind: "routine", id, parent: null, archived: false },
  body: {
    ...{ title, area: "Health", objective: "" },
    steps: [{ item: "bridge", amount: "", minutes: 10 }],
  },
});

test("a new entry starts from a saved routine by one tap", async (t) => {
  const { page, button, navigate, snapshot, itemsOf, recordsOf } =
    await openApp(t, {
      width: 375,
      touch: true,
      records: [exercise, routine("a", "Daily rehab"), routine("b", "Short")],
    });
  await navigate("Planner");
  await button("+ New entry").click();
  await page.getByLabel("Title", { exact: true }).waitFor();
  // Every field of the form starts at the same left edge as the title.
  const edges = await page
    .locator(".editor > label input, .editorMain > label:nth-child(odd) > *")
    .evaluateAll((all) => [
      ...new Set(all.map((el) => Math.round(el.getBoundingClientRect().x))),
    ]);
  assert.equal(edges.length, 1);
  const title = page.getByLabel("Title", { exact: true });
  await button("Short").click();
  assert.equal(await title.inputValue(), "Short");
  await button("Daily rehab").click();
  assert.equal(await title.inputValue(), "Daily rehab");
  assert.equal(await page.getByLabel("Duration (minutes)").inputValue(), "10");
  await snapshot("planner-routine");
  // Another tap takes it out again.
  await button("Daily rehab").click();
  assert.equal(await title.inputValue(), "");
  assert.equal(await page.getByLabel("Entry type").inputValue(), "task");
  await title.fill("My rehab");
  await button("Daily rehab").click();
  assert.equal(await title.inputValue(), "My rehab");
  await page.getByLabel("Time", { exact: true }).fill("20:30");
  await button("Save").click();
  await button("+ New entry").waitFor();
  const [item] = await itemsOf();
  assert.equal(item.area, "Health");
  assert.equal(item.kind, "block");
  const [plan] = await recordsOf("plan");
  assert.equal(plan.parent, "a");
  assert.equal(plan.body.entry, item.id);
  assert.equal(plan.body.steps[0].title, "Glute bridge");
  assert.equal((await recordsOf("routine")).length, 2);
});

test("Planner keeps one row of choices and no bar without changes", async (t) => {
  const { page, button, navigate, snapshot } = await openApp(t, {
    width: 320,
    touch: true,
    items: [block("rehab", "Rehab as prescribed", on(7), "20:30")],
  });
  await navigate("Planner");
  await page.getByText("7 entries, first at 05:30").waitFor();
  await snapshot("planner-320");
  await button("Templates").click();
  const box = page.getByLabel("Repeat for 7 days");
  const size = (await box.boundingBox())!;
  assert.equal(size.width, size.height);
  await snapshot("planner-templates-320");
  await button("Plan week").click();
  await page.getByText("Nothing planned").first().waitFor();
  assert.equal(await page.locator(".weekSave").count(), 0);
  // One day shows at a time, and the strip says which days have something.
  const days = page.getByRole("region", { name: "Week plan" });
  const strip = days.getByRole("group", { name: "Day of the week" });
  assert.equal(await strip.getByRole("button").count(), 7);
  assert.equal(await days.getByRole("region").count(), 1);
  await strip.getByRole("button", { name: /^Wednesday .*1 entry$/ }).click();
  await days.getByRole("button", { name: /Rehab as prescribed/ }).waitFor();
  await snapshot("planner-day-320");
  // What a day still lacks unfolds to one name on each line.
  const gaps = page.locator("details.gap").first();
  await gaps.locator("summary").click();
  assert((await gaps.getByRole("listitem").count()) > 1);
  await snapshot("planner-gaps-320");
  await unfold(page, "Change several entries");
  await page.getByRole("checkbox", { name: /Rehab as prescribed/ }).check();
  await snapshot("planner-several-320");
  await unfold(page, "Fill this week");
  await button("Add template").click();
  await page.locator(".weekSave").waitFor();
  await snapshot("planner-week-320");
  await button("Entries").click();
  await button("+ New entry").waitFor();
  // An entry goes to the day that shows, and the week is still there after it.
  await button("Plan week").click();
  await button("Discard").click();
  await strip.getByRole("button", { name: /^Friday/ }).click();
  await button("+ Add to Friday").click();
  assert.equal(
    await page.getByLabel("Date", { exact: true }).inputValue(),
    on(9),
  );
  await page.getByLabel("Title", { exact: true }).fill("Call home");
  await button("Save").click();
  await strip.getByRole("button", { name: /^Friday .*1 entry$/ }).waitFor();
  await days.getByRole("button", { name: /Call home/ }).waitFor();
});
