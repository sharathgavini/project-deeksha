import assert from "node:assert/strict";
import { test } from "node:test";
import { shift, weekday } from "../../web/shared/dates.ts";
import { on, today } from "../helpers/app.ts";
import {
  dishesOf,
  hold,
  openTwo,
  sharePorridge,
  showDays,
} from "../helpers/household.ts";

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
  await mine.dish().fill("Khichdi");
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
    await theirs.pick("Khichdi");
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
  await tap("Log food: Mid-day snack");
  await meals.getByRole("button", { name: /Khichdi.*Logged/ }).click();
  const [log] = await mine.recordsOf("food");
  assert.deepEqual(
    [log.body.portions, log.body.items, log.body.dish],
    [2, [], khichdi!.id],
  );
  assert.deepEqual((await theirs.read()).records, []);
  await press("Undo");
  await press("Log food");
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
  await mine.dish().fill("Secret mango");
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
  await mine.press("Log food");
  await mine.drawer.waitFor({ state: "hidden" });
  const [log] = await mine.recordsOf("food");
  assert.equal(log.body.day, dinner.body && today);
  assert(shift(today, 1) === on(1));
});

test("a meal repeats for both, and one day or the rest can change", async (t) => {
  const [mine, theirs] = await openTwo(t);
  await sharePorridge(mine, theirs);
  const { page, drawer, tap, press } = mine;
  const closed = () => drawer.waitFor({ state: "hidden" });
  const nuts = (who: typeof mine) =>
    who.page.locator(".weekDays").getByRole("button", { name: /^Nuts/ });
  await mine.openFood("Week");
  await tap("Add a meal on " + weekday(today));
  await mine.dish().fill("Nuts");
  await mine.more();
  await drawer.getByLabel("Repeat").selectOption("Every day");
  await drawer.getByLabel("Ends").selectOption("After a number of times");
  await drawer.getByLabel("Times", { exact: true }).fill("5");
  await mine.snapshot("repeat-375");
  await press("Save");
  await closed();
  // Wednesday to Sunday, and no row for each day.
  await showDays(mine);
  const days = Array.from({ length: 5 }, (_, i) => on(i));
  await nuts(mine).nth(4).waitFor();
  assert.equal(await nuts(mine).count(), 5);
  assert.equal(await nuts(mine).getByText("Repeats").count(), 5);
  await theirs.openFood("Week");
  await nuts(theirs).nth(4).waitFor();

  // The partner skips one day and changes another.
  await nuts(theirs).nth(1).click();
  await theirs.drawer.getByText(/^Repeats every day until/).waitFor();
  await theirs.snapshot("repeat-day-375");
  await theirs.press("Skip this day");
  await theirs.drawer.waitFor({ state: "hidden" });
  await nuts(theirs).nth(1).click();
  await theirs.press("Change this day");
  await theirs.dish().fill("Fruit");
  await theirs.press("Save");
  await theirs.drawer.waitFor({ state: "hidden" });
  await page.getByRole("button", { name: /^Fruit/ }).waitFor();
  assert.equal(await nuts(mine).count(), 3);
  assert.deepEqual(
    (await dishesOf(mine))
      .filter((d) => d.id.includes("-2026-03-"))
      .map((d) => [d.body.day, d.body.title]),
    [[days[2], "Fruit"]],
  );

  // One tap logs one day of it.
  await mine.navigate("Today");
  await tap("Log food: Mid-day snack");
  await page
    .getByRole("region", { name: "Meals" })
    .getByRole("button", { name: /Nuts.*Logged/ })
    .waitFor();

  // From Saturday on it is something else. The days before stay.
  await mine.openFood("Week");
  await nuts(mine).nth(1).click();
  await press("Change from this day on");
  await mine.dish().fill("Seeds");
  await press("Save");
  await closed();
  await page
    .getByRole("button", { name: /^Seeds/ })
    .nth(1)
    .waitFor();
  assert.equal(await nuts(mine).count(), 1);
  await page
    .getByRole("button", { name: /^Seeds/ })
    .nth(1)
    .click();
  await press("Stop from this day on");
  await closed();
  assert.equal(await page.getByRole("button", { name: /^Seeds/ }).count(), 1);
});

test("a repeat for just me can skip a day, move a day and stop", async (t) => {
  const [mine, theirs] = await openTwo(t);
  await sharePorridge(mine, theirs);
  const { page, drawer, tap, press } = mine;
  const closed = () => drawer.waitFor({ state: "hidden" });
  const tea = page.getByRole("button", { name: /^Tea/ });
  await mine.openFood("Week");
  await tap("Add a meal on " + weekday(today));
  await mine.dish().fill("Tea");
  await mine.more();
  await drawer.getByLabel("Just me").check();
  await drawer.getByLabel("Repeat").selectOption("On chosen weekdays");
  for (const name of ["Wednesday", "Friday", "Saturday"]) await press(name);
  await press("Save");
  await closed();
  await showDays(mine);
  await tea.nth(2).waitFor();
  assert.equal(await tea.count(), 3);
  await tea.nth(1).click();
  await press("Skip this day");
  await closed();
  assert.equal(await tea.count(), 2);
  await tea.nth(1).click();
  await press("Change this day");
  await drawer.getByLabel("Date").fill(on(4));
  await press("Save");
  await closed();
  await page.locator(".weekDays").waitFor();
  assert.deepEqual(
    (await mine.recordsOf("meal")).map((m) => [m.body.day, m.archived]).sort(),
    [
      [on(2), true],
      [on(3), true],
      [on(4), false],
    ],
  );
  await showDays(mine);
  await tea.first().click();
  await press("Stop from this day on");
  await closed();
  assert.equal(await tea.count(), 1);
  assert(!JSON.stringify(await theirs.read()).includes("Tea"));
});

test("a vegetarian day offers vegetarian dishes, warns and skips repeats", async (t) => {
  const [mine, theirs] = await openTwo(t);
  await sharePorridge(mine, theirs);
  const { page, drawer, tap, press } = mine;
  const closed = () => drawer.waitFor({ state: "hidden" });
  const plan = async (
    title: string,
    date: string,
    { veg = "", daily = false } = {},
  ) => {
    await tap("Add a meal on " + weekday(date));
    await mine.dish().fill(title);
    await mine.more();
    if (veg) await drawer.getByLabel("Vegetarian").selectOption(veg);
    if (daily) await drawer.getByLabel("Repeat").selectOption("Every day");
    await press("Save");
    await closed();
  };
  await mine.openFood("Week");
  await plan("Dal", today, { veg: "yes" });
  await plan("Curry", today, { veg: "no", daily: true });

  // The partner chooses Friday, and it counts for both.
  await theirs.openFood("Week");
  await theirs.tap("Meals and times");
  await theirs.press("Vegetarian");
  await theirs.press("Friday");
  await theirs.snapshot("veg-days-375");
  await theirs.press("Save");
  await theirs.drawer.waitFor({ state: "hidden" });
  await showDays(mine);
  const friday = page.getByRole("region", { name: "Friday" });
  await friday.getByText("Vegetarian for " + theirs.name).waitFor();
  await friday.getByText("Curry is skipped on this day.").waitFor();
  await page
    .getByRole("region", { name: "Saturday" })
    .getByRole("button", { name: /^Curry/ })
    .waitFor();

  await tap("Add a meal on Friday");
  await drawer.getByText(/^Vegetarian day for/).waitFor();
  const offered = drawer
    .getByRole("group", { name: "Pick a dish" })
    .getByRole("button");
  assert.deepEqual(await offered.allTextContents(), ["Dal"]);
  await mine.dish().fill("Fish");
  await drawer.getByText("not marked vegetarian. You can still").waitFor();
  await mine.snapshot("veg-warning-375");
  await press("Save");
  await closed();
  await friday.getByRole("button", { name: /^Fish.*Not vegetarian/ }).waitFor();
  await mine.snapshot("veg-week-375");
  // The other person cannot change these days, only see them.
  await tap("Meals and times");
  await press("Vegetarian");
  await drawer.getByText(theirs.name + ": Friday").waitFor();
});

test("logging one meal leaves the others as they are, and each tap counts", async (t) => {
  const [mine, theirs] = await openTwo(t);
  await sharePorridge(mine, theirs);
  const { page } = mine;
  await mine.navigate("Today");
  const meals = page.getByRole("region", { name: "Meals" });
  const lunch = meals.getByRole("button", { name: "Log food: Lunch" });
  const dinner = meals.getByRole("button", { name: "Log food: Dinner" });
  const look = () =>
    dinner.evaluate((el) => {
      const { color, backgroundColor } = getComputedStyle(el);
      return [color, backgroundColor, (el as HTMLButtonElement).disabled];
    });
  await page.mouse.move(0, 0);
  const before = await look();
  const first = await hold(mine, "track");
  await lunch.click();
  await first.held;
  await page.mouse.move(0, 0);
  await lunch.getByText("Logging…").waitFor();
  assert.deepEqual(await look(), before);
  await mine.snapshot("log-busy-375");
  // The second one waits for its turn, and two taps on it are one.
  await dinner.click();
  await dinner.dispatchEvent("click");
  await first.release();
  await meals.getByRole("button", { name: "Undo log: Lunch" }).waitFor();
  await meals.getByRole("button", { name: "Undo log: Dinner" }).waitFor();
  assert.equal((await mine.recordsOf("food")).length, 2);
  await meals.getByRole("button", { name: "Undo log: Lunch" }).click();
  await lunch.waitFor();
  assert.deepEqual(
    (await mine.recordsOf("food"))
      .filter((f) => !f.archived)
      .map((f) => f.body.slot),
    ["Dinner"],
  );
  // One that fails says so and can be tapped again.
  await page.route("**/track", (route) => route.abort());
  await lunch.click();
  await page.getByText(/^Save failed/).waitFor();
  await page.unroute("**/track");
  await lunch.click();
  await meals.getByRole("button", { name: "Undo log: Lunch" }).waitFor();
});

test("the More menu has a heading, a close button and no ring after a touch", async (t) => {
  const [mine] = await openTwo(t);
  const { page, button } = mine;
  const menu = page.getByRole("dialog", { name: "More" });
  const close = menu.getByRole("button", { name: "Close menu" });
  const ring = () => close.evaluate((el) => getComputedStyle(el).outlineStyle);
  await button("More").click();
  await menu.getByRole("heading", { name: "More" }).waitFor();
  const { width, height } = (await close.boundingBox())!;
  assert(width >= 44 && height >= 44);
  assert.equal(await ring(), "none");
  await mine.snapshot("more-menu-375");
  await close.click();
  await menu.waitFor({ state: "hidden" });
  await button("More").focus();
  await page.keyboard.press("Enter");
  assert.equal(await ring(), "solid");
});

test("a phone marks a vegetarian day before it has a meal", async (t) => {
  const [mine, theirs] = await openTwo(t);
  await sharePorridge(mine, theirs);
  await mine.openFood("Week");
  await mine.tap("Meals and times");
  await mine.press("Vegetarian");
  await mine.press("Friday");
  await mine.press("Save");
  await mine.drawer.waitFor({ state: "hidden" });
  // Nothing is planned in the next week, and Friday is not its open day.
  await mine.tap("Week after");
  const friday = mine.page.getByRole("region", { name: "Friday" });
  await friday.getByText(/^Vegetarian for you/).waitFor();
  await mine.snapshot("veg-empty-375");
});
