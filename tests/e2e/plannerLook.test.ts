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
  assert.equal(await page.locator(".hint").textContent(), "10 min");
  await snapshot("planner-routine");
  // Another tap takes it out again.
  await button("Daily rehab").click();
  assert.equal(await title.inputValue(), "");
  assert.equal(await page.getByLabel("Entry type").inputValue(), "task");
  await title.fill("My rehab");
  await button("Daily rehab").click();
  assert.equal(await title.inputValue(), "My rehab");
  await page.getByLabel("From", { exact: true }).fill("20:30");
  assert.equal(
    await page.getByLabel("To", { exact: true }).inputValue(),
    "20:40",
  );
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

test("a saved time block is given an end, repeated on chosen days and taken back", async (t) => {
  const { page, button, navigate, snapshot, itemsOf } = await openApp(t, {
    width: 320,
    touch: true,
    items: [block("bad", "Badminton", on(5), "05:00")],
  });
  const open = async () => {
    await page
      .getByRole("button", { name: /^Badminton/ })
      .first()
      .click();
    await button("Edit block").click();
  };
  await navigate("Planner");
  await open();
  await page.getByLabel("To", { exact: true }).fill("06:15");
  await page.getByText("1 h 15 min", { exact: true }).waitFor();
  // The start moves the end along.
  await page.getByLabel("From", { exact: true }).fill("05:30");
  assert.equal(
    await page.getByLabel("To", { exact: true }).inputValue(),
    "06:45",
  );
  await page.getByLabel("Repeat").selectOption("Chosen days");
  await button("Wednesday").click();
  await page.getByLabel("Until").fill(on(15));
  await page.getByText(/^Adds 3 more, the last on/).waitFor();
  await snapshot("planner-repeat-320");
  const bar = page.locator(".editor > .buttons");
  assert((await bar.boundingBox())!.height < 70);
  await button("Save").click();
  await page.getByLabel("Repeat").waitFor({ state: "detached" });
  const all = await itemsOf();
  assert.deepEqual(
    all.map((i) => [i.date, i.time, i.kind, i.timing?.minutes]).sort(),
    [5, 7, 12, 14].map((n) => [on(n), "05:30", "block", 75]),
  );
  await open();
  await button("Remove this and 3 later").click();
  await page.getByText("4 entries removed.").waitFor();
  assert((await itemsOf()).every((i) => i.removed));
  await button("Undo").click();
  await page
    .getByRole("button", { name: /^Badminton/ })
    .first()
    .waitFor();
  assert((await itemsOf()).every((i) => !i.removed));
});

test("a routine added to a template stands in order of time", async (t) => {
  const { page, button, navigate, drawer } = await openApp(t, {
    width: 375,
    touch: true,
  });
  await navigate("Planner");
  await button("Templates").click();
  await button("Edit template").click();
  await drawer.getByRole("button", { name: "+ Add routine" }).click();
  const added = drawer.locator("fieldset").last();
  await added.getByLabel("Routine", { exact: true }).fill("Morning rehab");
  // It stays in place while it is typed in.
  await added.getByLabel("From", { exact: true }).fill("07:00");
  assert.equal(
    await added.getByLabel("Routine", { exact: true }).inputValue(),
    "Morning rehab",
  );
  await button("Save template").click();
  await drawer.waitFor({ state: "hidden" });
  const listed = await page.locator(".slots time").allTextContents();
  assert(listed.includes("07:00"));
  assert.deepEqual(listed, listed.toSorted());
  await button("Edit template").click();
  const starts = await drawer
    .getByLabel("From", { exact: true })
    .evaluateAll((all) => all.map((el) => (el as HTMLInputElement).value));
  assert.equal(starts.length, 8);
  assert.deepEqual(starts, starts.toSorted());
});

test("a block for Monday repeats on other days once Monday is taken out", async (t) => {
  const { page, button, navigate, snapshot, itemsOf } = await openApp(t, {
    width: 375,
    touch: true,
    items: [block("bad", "Badminton", on(5), "05:00")],
  });
  await navigate("Planner");
  await page
    .getByRole("button", { name: /^Badminton/ })
    .first()
    .click();
  await button("Edit block").click();
  await page.getByLabel("Repeat").selectOption("Chosen days");
  const monday = button("Monday");
  assert.equal(await monday.getAttribute("aria-pressed"), "true");
  await monday.click();
  assert.equal(await monday.getAttribute("aria-pressed"), "false");
  // No day at all cannot be saved.
  await page.getByText("Choose at least one day.").waitFor();
  await button("Save").click();
  assert.equal((await itemsOf()).length, 1);
  await button("Wednesday").click();
  await button("Friday").click();
  await page.getByLabel("Until").fill(on(15));
  await page.getByText(/^Moves from .* Adds 2 more, the last on/).waitFor();
  await snapshot("planner-repeat-without-monday");
  await button("Save").click();
  await page.getByLabel("Repeat").waitFor({ state: "detached" });
  const all = await itemsOf();
  assert.deepEqual(
    all.map((i) => i.date).sort(),
    [7, 9, 14].map((n) => on(n)),
  );
  assert.equal(all.find((i) => i.id === "bad")?.date, on(7));
});
