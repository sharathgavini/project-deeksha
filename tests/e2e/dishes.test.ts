// What the owner asked for after trying Meals on a phone.
import assert from "node:assert/strict";
import { test } from "node:test";
import { samplePhoto } from "../../scripts/samplePhoto.ts";
import { weekday } from "../../web/shared/dates.ts";
import { on, today } from "../helpers/app.ts";
import {
  dishesOf,
  openTwo,
  sharedOf,
  sharePorridge,
} from "../helpers/household.ts";

const picture = {
  ...{ name: "plate.jpg", mimeType: "image/jpeg" },
  buffer: samplePhoto(1200),
};

test("a meal has several dishes, and one tap and one photo cover it", async (t) => {
  const [mine, theirs] = await openTwo(t);
  await sharePorridge(mine, theirs);
  const { page, drawer, tap, press } = mine;
  const closed = () => drawer.waitFor({ state: "hidden" });
  await mine.openFood("Week");
  await tap("Add a meal on " + weekday(today));
  // Four names with only the keyboard.
  for (const [n, name] of [
    "Rice",
    "Lentil soup",
    "Coconut chutney",
    "Egg curry",
  ].entries()) {
    if (n) await mine.dish(n + 1).waitFor();
    await page.keyboard.type(name);
    if (n < 3) await page.keyboard.press("Enter");
  }
  // A clear name suggests that it is not vegetarian.
  const fourth = drawer.getByRole("group", { name: "Dish 4", exact: true });
  assert.equal(await fourth.getByLabel("Vegetarian").inputValue(), "no");
  await drawer.getByLabel("Repeat").waitFor();
  await mine.snapshot("dishes-375");
  assert.deepEqual(
    await mine.smallTargets(
      ".drawer :is(button, input:not([type=checkbox]), select, summary)",
    ),
    [],
  );
  await drawer
    .getByRole("group", { name: "Dish", exact: true })
    .getByLabel("Vegetarian")
    .selectOption("yes");
  await mine.more();
  for (const [dish, name, amount] of [
    ["Dish", "Rice", "100"],
    ["Dish 2", "Tomato", "50"],
    ["Dish 3", "Tomato", "30"],
  ]) {
    const group = drawer.getByRole("group", { name: dish, exact: true });
    await group.getByRole("button", { name: "+ Add ingredient" }).click();
    await group.getByLabel("Name", { exact: true }).fill(name);
    await group.getByLabel("Quantity").fill(amount);
  }
  await drawer
    .getByRole("group", { name: "Dish 2", exact: true })
    .getByLabel("Your portions")
    .fill("2");
  await drawer
    .getByRole("combobox", { name: "Meal" })
    .selectOption("Breakfast");
  await press("Save");
  await closed();
  const four = (await dishesOf(mine)).filter(
    (d) => d.body.slot === "Breakfast",
  );
  assert.deepEqual(
    four.map((d) => [d.body.title, d.body.veg]),
    [
      ["Rice", true],
      ["Lentil soup", undefined],
      ["Coconut chutney", undefined],
      ["Egg curry", false],
    ],
  );
  // Each with its mark, which is told in words too.
  const now = page.getByRole("region", { name: weekday(today) });
  const breakfast = now.locator(".slot", { hasText: "Breakfast" });
  await breakfast
    .getByRole("img", { name: "Vegetarian", exact: true })
    .waitFor();
  await breakfast.getByRole("img", { name: "Not vegetarian" }).waitFor();

  // Ingredients of all dishes add up by themselves.
  await tap("Groceries");
  await mine.line("Rice").getByText("200 g").waitFor();
  await mine.line("Tomato").getByText("210 g").waitFor();
  await mine.line("Tomato").getByText("Lentil soup, Coconut chutney").waitFor();

  // One dish is left out, the rest is logged with one tap and one photo.
  await tap("Week");
  await breakfast.getByRole("button", { name: /^Egg curry/ }).click();
  await press("Remove from plan");
  await closed();
  await tap("Log food: Breakfast, " + weekday(today));
  await breakfast.getByText("Logged", { exact: true }).waitFor();
  const logs = async () =>
    (await mine.recordsOf("food")).filter((f) => !f.archived);
  assert.deepEqual(
    (await logs()).map((f) => [f.body.title, f.body.portions]),
    [
      ["Rice", 1],
      ["Lentil soup", 2],
      ["Coconut chutney", 1],
    ],
  );
  await breakfast.getByLabel(/^Add photo/).setInputFiles(picture);
  await breakfast.getByRole("img", { name: /^Photo of Breakfast/ }).waitFor();
  await mine.snapshot("meal-logged-375");
  assert.equal((await logs()).filter((f) => f.body.photo).length, 1);

  // Each dish is there by itself the next time, for the partner as well.
  await theirs.openFood("Week");
  await theirs.tap("Add a meal on " + weekday(on(1)));
  await theirs.pick("Lentil soup");
  await theirs.drawer.getByText(/ 2 · You 1 · 1 ingredient/).waitFor();
});

test("a meal that exists can start to repeat, also one for just me", async (t) => {
  const [mine, theirs] = await openTwo(t);
  await sharePorridge(mine, theirs);
  const { page, drawer, tap, press } = mine;
  const closed = () => drawer.waitFor({ state: "hidden" });
  const cards = (name: RegExp) =>
    page.locator(".weekDays").getByRole("button", { name });
  await mine.openFood("Week");
  await cards(/^Test porridge.*19:45/).click();
  await press("Edit");
  const repeat = drawer.getByLabel("Repeat");
  assert.equal(await repeat.locator("option:checked").innerText(), "Never");
  await repeat.selectOption("Every day");
  await mine.snapshot("edit-repeat-375");
  await press("Save");
  await closed();
  // From Wednesday to Sunday, once on each day.
  await cards(/^Test porridge.*19:45.*Repeats/)
    .nth(4)
    .waitFor();
  assert.equal(await cards(/^Test porridge.*19:45/).count(), 5);
  const [row] = await sharedOf(mine, "repeat");
  assert.equal(row.body.from, today);

  // One that was logged stays, and the repeat goes on after it.
  await cards(/^Test porridge(?!.*19:45)/).click();
  await press("Log food");
  await closed();
  await cards(/^Test porridge(?!.*19:45)/).click();
  await press("Edit");
  await repeat.selectOption("Every day");
  await press("Save");
  await closed();
  await cards(/^Test porridge(?!.*19:45)/)
    .nth(4)
    .waitFor();
  assert.equal(await cards(/^Test porridge(?!.*19:45)/).count(), 5);
  assert.equal((await dishesOf(mine)).length, 1);
  await cards(/^Test porridge(?!.*19:45)/)
    .first()
    .click();
  await drawer.getByText(/^Logged 1 time/).waitFor();
  await drawer.getByRole("button", { name: "Close details" }).click();

  await tap("Add a meal on " + weekday(on(1)));
  await mine.dish().fill("Secret tea");
  await drawer.getByLabel("Just me").check();
  await press("Save");
  await closed();
  await cards(/^Secret tea/).click();
  await press("Edit");
  await repeat.selectOption("Every other day");
  await press("Save");
  await closed();
  await cards(/^Secret tea/)
    .nth(1)
    .waitFor();
  assert.equal(await cards(/^Secret tea/).count(), 2);
  // One day of it tells where the repeat is changed.
  await cards(/^Secret tea/)
    .first()
    .click();
  await press("Change this day");
  await drawer.getByText(/one day of a repeat/).waitFor();
  assert(!JSON.stringify(await theirs.read()).includes("Secret"));
});

test("food that was not planned is logged in Meals, with its photo first", async (t) => {
  const [mine, theirs] = await openTwo(t);
  await sharePorridge(mine, theirs);
  const { page, drawer, tap, press } = mine;
  await mine.openFood("Week");
  await tap("+ Log other food");
  const form = drawer.getByRole("form", { name: "Log food" });
  const [first, name] = await Promise.all([
    form.locator(".addPhoto").boundingBox(),
    mine.dish().boundingBox(),
  ]);
  assert(first!.y < name!.y && first!.height >= 44);
  await drawer.getByLabel("Add photo").setInputFiles(picture);
  await drawer.getByRole("img", { name: "Chosen photo" }).waitFor();
  await mine.dish().fill("Rice");
  await press("+ Dish");
  await page.keyboard.type("Soup");
  await drawer
    .getByRole("combobox", { name: "Meal" })
    .selectOption("Breakfast");
  await mine.snapshot("log-dishes-375");
  await press("Save");
  await drawer.waitFor({ state: "hidden" });
  const logs = await mine.recordsOf("food");
  assert.deepEqual(
    logs.map((f) => [f.body.title, !!f.body.photo]),
    [
      ["Rice", true],
      ["Soup", false],
    ],
  );
  const now = page.getByRole("region", { name: weekday(today) });
  await now.getByRole("img", { name: "Photo of Rice" }).waitFor();
  await mine.snapshot("week-log-375");
  // Found by any dish of the meal, which it then names.
  await tap("Photos");
  await page.getByLabel("Dish or food").fill("soup");
  await page.getByRole("img", { name: "Photo of Rice" }).click();
  await drawer.getByText("With Soup").waitFor();
  await drawer.getByRole("button", { name: "Close details" }).click();
  await tap("Week");
  await now.getByRole("button", { name: /^Soup.*Eaten/ }).click();
  await press("Archive food");
  await drawer.waitFor({ state: "hidden" });
  assert.equal(await now.getByRole("button", { name: /^Soup/ }).count(), 0);
  await tap("Photos");
  await page.getByRole("button", { name: "+ Log other food" }).waitFor();
  assert(!JSON.stringify(await theirs.read()).includes("Soup"));
});

test("Today tells what to buy, and one tick counts for both and in the list", async (t) => {
  const [mine, theirs] = await openTwo(t);
  await sharePorridge(mine, theirs);
  const { page, drawer, tap, press } = mine;
  const closed = () => drawer.waitFor({ state: "hidden" });
  const plan = async (
    date: string,
    title: string,
    item: string,
    { own = false, when = "" } = {},
  ) => {
    await tap("Add a meal on " + weekday(date));
    await mine.dish().fill(title);
    await mine.more();
    await press("+ Add ingredient");
    await drawer.getByLabel("Name", { exact: true }).fill(item);
    await drawer.getByLabel("Quantity").fill("250");
    if (when) await drawer.getByLabel("When to buy").selectOption(when);
    if (own) await drawer.getByLabel("Just me").check();
    if (item === "Eggs") await mine.snapshot("when-to-buy-375");
    await press("Save");
    await closed();
  };
  await mine.openFood("Week");
  await plan(today, "Grill", "Chicken");
  await plan(on(2), "Omelette", "Eggs");
  await plan(on(1), "Salad", "Lettuce", { when: "That morning" });
  await plan(today, "Snack", "Prawns", { own: true });
  await theirs.navigate("Today");
  await mine.navigate("Today");
  const list = (who: typeof mine) =>
    who.page.getByRole("region", { name: "To buy" });
  const line = (who: typeof mine, name: string) =>
    list(who).locator("li", { hasText: name });
  await line(mine, "Chicken").getByText("500 g").waitFor();
  // Its Sunday is over, so it shows from today on.
  await line(mine, "Eggs").getByText("500 g").waitFor();
  await line(mine, "Prawns").getByText("Just me").waitFor();
  assert.equal(await line(mine, "Lettuce").count(), 0);
  await mine.snapshot("to-buy-375");
  await theirs.page.reload();
  await line(theirs, "Chicken").waitFor();
  assert.equal(await line(theirs, "Prawns").count(), 0);

  await line(mine, "Chicken").getByRole("checkbox").check();
  await line(mine, "Prawns").getByRole("checkbox").check();
  await page.getByText("Saved", { exact: true }).waitFor();
  await theirs.page.reload();
  await line(theirs, "Eggs").waitFor();
  assert.equal(await line(theirs, "Chicken").count(), 0);
  await page.reload();
  await line(mine, "Eggs").waitFor();
  assert.equal(await line(mine, "Prawns").count(), 0);
  assert.equal(await line(mine, "Chicken").count(), 0);
  await mine.openFood("Groceries");
  assert(await mine.line("Chicken").getByRole("checkbox").isChecked());
  await mine.line("Eggs").getByText("Buy on the Sunday before").waitFor();

  // The day ahead in the Planner, and nothing once the meal is gone.
  await mine.navigate("Planner");
  await page.getByLabel("Day", { exact: true }).fill(on(1));
  await line(mine, "Lettuce").waitFor();
  assert.equal(await line(mine, "Eggs").count(), 0);
  // The choice is remembered for the next time.
  await mine.openFood("Week");
  await page.getByRole("button", { name: /^Salad/ }).click();
  await press("Remove from plan");
  await closed();
  await mine.navigate("Planner");
  await page.getByLabel("Day", { exact: true }).fill(on(1));
  await page
    .getByText(/Unscheduled|No entries/)
    .first()
    .waitFor();
  assert.equal(await list(mine).count(), 0);
  const [buy] = await sharedOf(mine, "buy");
  assert.deepEqual(buy.body.when, { lettuce: "day" });
  assert(!JSON.stringify(await theirs.read()).includes("rawns"));
});

const longName =
  "Chicken fried rice with spring onions, carrots and a very long name";
// MEAL-17. The suggestions once lost their padding inside the log form.
test("both meal forms offer light, even suggestions on every phone", async (t) => {
  const [mine, theirs] = await openTwo(t, [], true);
  await sharePorridge(mine, theirs);
  const { page, drawer, tap, press } = mine;
  await mine.openFood("Week");
  await tap("Add a meal on " + weekday(today));
  await page.keyboard.type(longName);
  await page.keyboard.press("Enter");
  await mine.dish(2).fill("Curd");
  await press("Save");
  await drawer.waitFor({ state: "hidden" });
  const forms = [
    ["log", () => tap("+ Log other food")],
    ["plan", () => tap("Add a meal on " + weekday(today))],
  ] as const;
  for (const [form, open] of forms) {
    await open();
    for (const width of [375, 390, 430]) {
      await page.setViewportSize({ width, height: 900 });
      const picks = drawer.getByRole("group", { name: "Pick a dish" });
      await picks.getByText("Recent", { exact: true }).waitFor();
      const chips = await picks.locator("button > span").evaluateAll((all) =>
        all.map((el) => {
          const { paddingLeft, paddingRight } = getComputedStyle(el);
          const { width } = el.getBoundingClientRect();
          return [paddingLeft, paddingRight, Math.round(width)].join();
        }),
      );
      assert.equal(chips.length, 3);
      assert.equal(new Set(chips).size, 1, chips.join(" "));
      assert.match(chips[0], /^12px,12px,/);
      assert.deepEqual(
        await mine.smallTargets(
          ".drawer :is(button, input:not([type=file], [type=checkbox]), select, summary)",
        ),
        [],
      );
      await mine.snapshot(`meal17-${form}-${width}`);
    }
    // The next dish is added right under the last one.
    await press("+ Dish");
    await mine.dish(2).waitFor();
    const gap = await drawer.locator(".dishes").evaluate((el) => {
      const rows = el.querySelectorAll(".dishRow");
      const add = el.querySelector(".addDish")!;
      return (
        add.getBoundingClientRect().top -
        rows[rows.length - 1].getBoundingClientRect().bottom
      );
    });
    assert(gap >= 0 && gap <= 14, "gap " + gap);
    await mine.snapshot(`meal17-${form}-two`);
    await drawer.getByRole("button", { name: "Cancel" }).click();
    const leave = page.getByRole("button", { name: "Discard", exact: true });
    if (await leave.isVisible()) await leave.click();
    await drawer.waitFor({ state: "hidden" });
  }
});
