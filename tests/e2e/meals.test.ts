import assert from "node:assert/strict";
import { test } from "node:test";
import { shift, weekday } from "../../web/shared/dates.ts";
import { on, today } from "../helpers/app.ts";
import { dishesOf, openTwo, sharePorridge } from "../helpers/household.ts";

test("a meal needs only a name, and each amount returns the next time", async (t) => {
  const [mine, theirs] = await openTwo(t);
  await sharePorridge(mine, theirs);
  const { page, drawer, tap, press, navigate } = mine;
  // Directly under More, with nothing else that plans a week.
  await mine.button("More").click();
  await page
    .getByRole("dialog", { name: "More" })
    .getByRole("button", { name: "Meals", exact: true })
    .click();
  await tap("Add a meal on " + weekday(today));
  await drawer.getByLabel("Title").fill("Khichdi");
  await mine.snapshot("add-meal-375");
  await mine.more();
  await drawer.getByLabel("Your portions").fill("2");
  await drawer.getByLabel("Portions for " + theirs.name).fill("1.5");
  await mine.snapshot("add-meal-more-375");
  await press("Save");
  await drawer.waitFor({ state: "hidden" });
  const khichdi = (await dishesOf(mine)).find(
    (d) => d.body.title === "Khichdi",
  );
  assert.deepEqual(khichdi?.body.items, []);

  // It adds nothing to the list, and tells so instead of a zero.
  await tap("Groceries");
  await mine.line("Oats").waitFor();
  assert.equal(await mine.list.getByText("Khichdi").count(), 0);
  // The partner sees it, and picks it again with the same amounts, any day and
  // as often as wanted.
  await theirs.openFood("Week");
  await theirs.page.getByRole("button", { name: /^Khichdi/ }).waitFor();
  for (const meal of ["Lunch", "Lunch"]) {
    await theirs.tap("Add a meal on " + weekday(on(1)));
    await theirs.drawer.getByLabel("Dish").selectOption("Khichdi");
    await theirs.drawer
      .getByText(`${mine.name} 2 · You 1.5`)
      .or(theirs.drawer.getByText(`You 1.5 · ${mine.name} 2`))
      .waitFor();
    await theirs.drawer
      .getByRole("combobox", { name: "Meal" })
      .selectOption(meal);
    await theirs.press("Save");
    await theirs.drawer.waitFor({ state: "hidden" });
  }
  assert.equal(
    (await dishesOf(mine)).filter((d) => d.body.day === on(1)).length,
    2,
  );

  // One tap on Today logs the own portion, for this person only.
  await navigate("Today");
  const meals = page.getByRole("region", { name: "Meals" });
  await tap("Ate Khichdi");
  await meals.getByRole("button", { name: /Khichdi.*Logged/ }).click();
  const [log] = await mine.recordsOf("food");
  assert.deepEqual(
    [log.body.portions, log.body.items, log.body.dish],
    [2, [], khichdi!.id],
  );
  assert.deepEqual((await theirs.read()).records, []);
  await press("Undo Ate it");
  await press("Ate it");
  await drawer.waitFor({ state: "hidden" });
  assert.equal((await mine.recordsOf("food")).length, 1);
  await navigate("Health");
  await tap("Food");
  await page.getByText(/2 portions · calories unknown/).waitFor();
  await tap("Meals");
  await page.locator(".weekDays").waitFor();
});

test("a meal for just me stays away from the partner and the list", async (t) => {
  const [mine, theirs] = await openTwo(t);
  await sharePorridge(mine, theirs);
  const { page, drawer, tap, press } = mine;
  await mine.openFood("Week");
  await tap("Add a meal on " + weekday(today));
  await drawer.getByLabel("Title").fill("Secret mango");
  await mine.more();
  await drawer.getByLabel("Just me").check();
  assert.equal(
    await drawer.getByLabel("Portions for " + theirs.name).count(),
    0,
  );
  await press("+ Add ingredient");
  await drawer.getByLabel("Name", { exact: true }).fill("Mango");
  await press("Save");
  await drawer.waitFor({ state: "hidden" });
  const card = page.getByRole("button", { name: /^Secret mango/ });
  await card.getByText("Just me").waitFor();
  await tap("Groceries");
  await mine.line("Oats").waitFor();
  assert.equal(await mine.line("Mango").count(), 0);
  assert(!JSON.stringify(await theirs.read()).includes("ango"));
  await theirs.openFood("Week");
  assert.equal(await theirs.page.getByText("mango").count(), 0);
  // It can be changed and removed here too.
  await tap("Week");
  await card.click();
  await press("Edit");
  await drawer.getByLabel("Title").fill("Secret papaya");
  await press("Save");
  await drawer.waitFor({ state: "hidden" });
  await page.getByRole("button", { name: /^Secret papaya/ }).click();
  await press("Remove from plan");
  await drawer.waitFor({ state: "hidden" });
  assert.equal(await page.getByText("Secret papaya").count(), 0);
});

test("a day that is over is locked", async (t) => {
  const [mine, theirs] = await openTwo(t);
  const { dinner } = await sharePorridge(mine, theirs);
  await mine.page.clock.setFixedTime(new Date(on(1) + "T10:00:00+05:30"));
  await mine.page.reload();
  await mine.openFood("Week");
  assert.equal(await mine.button("Add a meal on " + weekday(today)).count(), 0);
  await mine.page
    .getByRole("button", { name: /^Test porridge.*19:45/ })
    .click();
  await mine.drawer.getByText("Past meals are locked.").waitFor();
  for (const name of ["Edit", "Swap", "Remove from plan"])
    assert.equal(await mine.drawer.getByRole("button", { name }).count(), 0);
  // It can still be logged late.
  await mine.press("Ate it");
  await mine.drawer.waitFor({ state: "hidden" });
  const [log] = await mine.recordsOf("food");
  assert.equal(log.body.day, dinner.body && today);
  assert(shift(today, 1) === on(1));
});
