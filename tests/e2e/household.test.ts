import assert from "node:assert/strict";
import { extras, porridge, porridgeLog } from "../fixtures/plan.ts";
import { test } from "node:test";
import { on, today } from "../helpers/app.ts";
import { weekday } from "../../web/shared/dates.ts";
import {
  dishesOf,
  hold,
  homeOf,
  openTwo,
  sharePorridge,
  showDays,
} from "../helpers/household.ts";

test("two people plan meals, shop from one list and settle a conflict", async (t) => {
  const [mine, theirs] = await openTwo(t);
  const { page, snapshot } = mine;
  const other = theirs.page;

  await mine.openFood("Week");
  await mine.tap("Start a household");
  await mine.tap("Invite your partner");
  const code = await page.locator(".code").innerText();
  await other.getByRole("button", { name: "More" }).click();
  await other.getByRole("button", { name: "Meals", exact: true }).click();
  const field = other.getByLabel("Code from your partner");
  await field.fill("not-a-code");
  await theirs.tap("Join household");
  await other.getByText(/^That code is not valid/).waitFor();
  await field.fill(code);
  await theirs.tap("Join household");
  await other
    .getByText(new RegExp("^You share this plan .* " + mine.name))
    .waitFor();
  assert.equal((await homeOf(theirs)).members.length, 2);
  await page
    .getByText(new RegExp("^You share this plan .* " + theirs.name))
    .waitFor();

  // Porridge for both today, from a recipe only one of them has.

  const add = page.getByRole("button", {
    name: "Add a meal on " + weekday(today),
  });
  await add.click();
  await mine.pick("Test porridge");
  await mine.more();
  await mine.drawer.getByLabel("Portions for " + theirs.name).fill("0.5");
  await mine.drawer.getByText("To cook, 1.5 portions").waitFor();
  await mine.drawer.getByText("120 g", { exact: true }).waitFor();
  await mine.press("Save");
  await mine.drawer.waitFor({ state: "hidden" });
  await add.click();
  await mine.dish().fill("Rice bowl");
  await mine.drawer
    .getByRole("combobox", { name: "Meal" })
    .selectOption("Lunch");
  await mine.more();
  await mine.press("+ Add ingredient");
  const part = mine.drawer.getByRole("group", { name: "Ingredient 1" });
  await part.getByLabel("Name").fill("Rice");
  await part.getByLabel("Quantity").fill("90");
  await mine.press("Save");
  await mine.drawer.waitFor({ state: "hidden" });
  await snapshot("week-375");
  const [dinner] = await dishesOf(mine);
  assert.equal(dinner.body.items[0].quantity, 80);
  await mine.tap("Groceries");
  await mine.line("Oats").getByText("120 g").waitFor();
  await mine.line("Milk").getByText("300 ml").waitFor();
  await mine.line("Rice").getByText("180 g").waitFor();
  assert.equal(await page.locator(".groceries li").count(), 3);

  // Both tick, and each sees the other's without reloading.
  await theirs.tap("Groceries");
  await theirs.line("Oats").getByRole("checkbox").check();
  await mine.line("Milk").getByRole("checkbox").check();
  await mine.list.getByText("2 of 3 bought").waitFor();
  await mine
    .line("Oats")
    .getByText("Bought by " + theirs.name)
    .waitFor();
  await theirs.list.getByText("2 of 3 bought").waitFor();
  assert(
    (
      await page
        .locator(".groceries label")
        .evaluateAll((all) =>
          all.map((el) => el.getBoundingClientRect().height),
        )
    ).every((height) => height >= 44),
  );
  await snapshot("groceries-375");

  // The partner swaps lunch, and only that changes on the list.
  await theirs.tap("Week");
  await other.getByRole("button", { name: /^Rice bowl/ }).click();
  await theirs.press("Swap");
  await theirs.drawer.getByRole("button", { name: /^Test porridge/ }).click();
  assert.equal(
    await theirs.drawer.getByRole("combobox", { name: "Meal" }).inputValue(),
    "lunch",
  );
  // Meanwhile the first one moves another meal, so this save is stale.
  await mine.tap("Week");
  await page.getByRole("button", { name: /^Test porridge/ }).click();
  await mine.press("Edit");
  await mine.drawer.getByLabel("Time").fill("19:45");
  await mine.press("Save");
  await mine.drawer.waitFor({ state: "hidden" });
  await theirs.press("Save");
  await theirs.drawer.getByText(/^Conflict/).waitFor();
  assert.equal(
    await theirs.drawer.getByRole("textbox", { name: "Swap for" }).inputValue(),
    "Test porridge",
  );
  await theirs.press("Save");
  await theirs.drawer.waitFor({ state: "hidden" });
  await mine.tap("Groceries");
  await mine.line("Oats").getByText("280 g").waitFor();
  await mine
    .line("Oats")
    .getByText(/More needed than the 120 g bought/)
    .waitFor();
  assert.equal(await mine.line("Rice").count(), 0);
  await mine.list.getByText("0 of 2 bought").waitFor();
  assert.equal(
    (await dishesOf(mine)).find((d) => d.id === dinner.id)?.body.time,
    "19:45",
  );
});

test("a copied week leaves this one and the recipe alone", async (t) => {
  const [mine, theirs] = await openTwo(t);
  const { page } = mine;

  await sharePorridge(mine, theirs);
  await mine.openFood("Week");
  const before = await dishesOf(mine);
  await mine.tap("Week after");
  await mine.tap("Copy or use a template");
  await mine.drawer.getByText("Adds 2 meals.").waitFor();
  await mine.press("Copy last week");
  await mine.drawer.waitFor({ state: "hidden" });
  await showDays(mine);
  await page
    .getByRole("button", { name: /^Test porridge/ })
    .first()
    .click();
  await mine.press("Edit");
  await mine.more();
  await mine.drawer.getByLabel("Your portions").fill("3");
  await mine.press("Save");
  await mine.drawer.waitFor({ state: "hidden" });
  const after = await dishesOf(mine);
  assert.equal(after.length, 4);
  for (const d of before)
    assert.deepEqual(
      after.find((x) => x.id === d.id),
      d,
    );
  assert.deepEqual(await mine.recordsOf("recipe"), [porridge]);
  await mine.tap("Copy or use a template");
  await mine.drawer.getByText(/^Nothing to add/).waitFor();
  await mine.press("Save this week or a day");
  await mine.drawer.getByLabel("Template name").fill("Usual week");
  await mine.press("Save template");
  await mine.drawer.getByText(/Whole week · Nothing to add/).waitFor();
  await page.keyboard.press("Escape");
});

test("a shared meal is cooked from Today and logged for one person only", async (t) => {
  const [mine, theirs] = await openTwo(t, extras(today));
  const { page, navigate, snapshot } = mine;
  const other = theirs.page;
  const { dinner } = await sharePorridge(mine, theirs);

  await navigate("Today");
  const row = (who: typeof page) =>
    who
      .getByRole("region", { name: "Meals" })
      .getByRole("article")
      .filter({ hasText: "Dinner" });
  await row(page)
    .getByRole("button", { name: /Shared/ })
    .click();
  await mine.drawer.getByText("Simmer gently.").waitFor();
  await mine.drawer.getByText("120 g", { exact: true }).waitFor();
  await snapshot("cook-375");
  await mine.press("Log food");
  await mine.drawer.waitFor({ state: "hidden" });
  await row(page)
    .getByRole("button", { name: /Shared · Logged/ })
    .waitFor();
  const [eaten] = await mine.recordsOf("food");
  assert.equal(eaten.body.dish, dinner.id);
  assert.equal(eaten.parent, null);
  assert.equal(eaten.body.portions, 1);
  assert.equal(eaten.body.items[0].quantity, 80);
  const seen = JSON.stringify(await theirs.read());
  for (const { id } of [eaten, porridge, ...extras(today)])
    assert(!seen.includes(id), id);
  await other.reload();
  assert.match(
    await row(other).innerText(),
    /0.5 portions · Shared · Not logged/,
  );
});

test("the shared week and the list fit in both themes", async (t) => {
  const [mine, theirs] = await openTwo(t);
  const { page, navigate, snapshot } = mine;

  await sharePorridge(mine, theirs);

  await navigate("Meals");
  for (const theme of ["light", "dark"])
    for (const width of [1320, 375]) {
      await page.setViewportSize({ width, height: 900 });
      await page.evaluate(
        (t) => (document.documentElement.dataset.theme = t),
        theme,
      );
      await navigate("Today");
      await navigate("Meals");
      for (const view of ["Week", "Groceries"]) {
        await mine.tap(view);
        await page.locator(".weekDays, .groceries").waitFor();
        assert(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        );
        await snapshot(`${view.toLowerCase()}-${theme}-${width}`);
      }
    }
});

test("a refresh under an open form does not hide a change elsewhere", async (t) => {
  const [mine, theirs] = await openTwo(t);
  const { page, snapshot } = mine;
  const other = theirs.page;
  const { dinner } = await sharePorridge(mine, theirs);
  await theirs.openFood("Week");
  await mine.openFood("Week");
  await mine.tap("Week");
  const evening = (p: typeof page) =>
    p
      .getByRole("region", { name: weekday(today) })
      .getByRole("button", { name: /^Test porridge.*19:45/ });
  // Mine first, as the home lists us.
  const portions = async () => {
    const { members } = await homeOf(mine);
    const dish = (await dishesOf(mine)).find((d) => d.id === dinner.id);
    return members.map((m) => dish?.body.portions[m.id]);
  };
  const look = await hold(mine, "home", (body) => !body.action);
  await look.held;
  await evening(page).click();
  await mine.press("Edit");
  await mine.more();
  await mine.drawer.getByLabel("Your portions").fill("1.5");
  await evening(other).click();
  await theirs.press("Edit");
  await theirs.more();
  await theirs.drawer.getByLabel("Your portions").fill("2");
  await theirs.press("Save");
  await theirs.drawer.waitFor({ state: "hidden" });
  await look.release();
  await mine.drawer
    .getByText(new RegExp("^Changed elsewhere.*" + theirs.name + " 2"))
    .waitFor();
  await mine.press("Save");
  await mine.drawer.getByText(/^Conflict/).waitFor();
  assert.deepEqual(await portions(), [1, 2]);
  assert.equal(
    await mine.drawer.getByLabel("Your portions").inputValue(),
    "1.5",
  );
  await snapshot("conflict-375");
  await mine.drawer.getByLabel("Portions for " + theirs.name).fill("2");
  await mine.press("Save");
  await mine.drawer.waitFor({ state: "hidden" });
  assert.deepEqual(await portions(), [1.5, 2]);
});

test("a logged meal that moves to today is not logged today", async (t) => {
  const [mine, theirs] = await openTwo(t);
  const { page, navigate } = mine;

  const { dinner } = await sharePorridge(mine, theirs);
  const meals = page.getByRole("region", { name: "Meals" });

  const eaten = porridgeLog(today);
  const { id, rev } = await homeOf(mine);
  const wrap = {
    kind: "dish",
    id: "wrap",
    archived: false,
    body: {
      ...dinner.body,
      slot: "Snack",
      title: "Test wrap",
      day: on(1),
    },
  };
  const wrapLog = {
    ...eaten,
    id: "wrap-log",
    body: {
      ...eaten.body,
      day: on(-1),
      title: "Test wrap",
      dish: "wrap",
    },
  };
  await mine.send("share", { home: id, rev, changes: [wrap] });
  await mine.send("track", {
    rev: (await mine.read()).rev,
    changes: [wrapLog],
  });
  await mine.send("share", {
    home: id,
    rev: rev + 1,
    changes: [{ ...wrap, body: { ...wrap.body, day: on() } }],
  });
  await page.reload();
  await meals.getByRole("button", { name: /Test wrap.*Not logged/ }).click();
  await mine.drawer.getByRole("button", { name: "Log food" }).waitFor();
  assert.equal(await mine.drawer.getByText(/^Logged/).count(), 0);
  await page.keyboard.press("Escape");
  assert.deepEqual(
    (await mine.read()).records.find((r) => r.id === "wrap-log"),
    wrapLog,
  );
  await navigate("Health");
  await mine.tap("Food");
  await page
    .getByRole("button", { name: "Log food: Dinner", exact: true })
    .waitFor();
  await mine.tap("Day before");
  await page.getByRole("button", { name: /^Test wrap.*Eaten/ }).waitFor();
});

test("leaving ends the sharing and keeps the log", async (t) => {
  const [mine, theirs] = await openTwo(t);
  const { page } = mine;

  await sharePorridge(mine, theirs);
  const eaten = porridgeLog(today);
  await mine.send("track", { rev: 1, changes: [eaten] });
  await mine.openFood("Week");
  await mine.tap("Leave household");
  await mine.tap("Leave now");
  await page.getByText("Plan meals together").waitFor();
  assert.equal((await mine.read()).home, null);
  assert((await mine.read()).records.some((r) => r.id === eaten.id));
  assert.equal((await homeOf(theirs)).members.length, 1);
});

test("meals are renamed, hidden and added, and each person sets their times", async (t) => {
  const [mine, theirs] = await openTwo(t);
  await sharePorridge(mine, theirs);
  const { drawer, page, tap, press } = mine;
  await mine.openFood("Week");
  await tap("Meals and times");
  // Ten in the morning, so the nearest one is suggested from now on.
  await drawer.getByLabel("Pre-workout").fill("10:05");
  await mine.snapshot("meal-times-375");
  await press("Save");
  await drawer.waitFor({ state: "hidden" });
  await tap("Meals and times");
  await press("Names");
  const meal = (n: number) =>
    drawer.getByRole("group", { name: new RegExp(`^Meal ${n}\\b`) });
  await meal(6).getByLabel("Name").fill("Supper");
  await press("Move Supper up");
  await press("Hide Mid-day snack");
  await press("+ Add a meal");
  await meal(7).getByLabel("Name").fill("Night shake");
  await mine.snapshot("meal-names-375");
  assert.deepEqual(await mine.smallTargets(".drawer button"), []);
  await press("Save");
  await drawer.waitFor({ state: "hidden" });
  await page
    .locator(".slot", { hasText: "Supper" })
    .getByText(/^19:45/)
    .first()
    .waitFor();
  await mine.button(/^Add a meal on Friday/).click();
  const pick = drawer.getByRole("combobox", { name: "Meal" });
  assert.deepEqual(await pick.locator("option").allInnerTexts(), [
    ...["Breakfast", "Pre-workout", "Lunch"],
    ...["Supper", "Pre-dinner snack", "Night shake"],
  ]);
  assert.equal(await pick.inputValue(), "preworkout");
  await press("Cancel");

  // The partner has the names, and keeps their own times.
  await theirs.page.reload();
  await theirs.openFood("Week");
  await theirs.page
    .locator(".slot", { hasText: "Supper" })
    .getByText(/^19:45/)
    .first()
    .waitFor();
  await theirs.tap("Meals and times");
  assert.equal(
    await theirs.drawer.getByLabel("Pre-workout").inputValue(),
    "12:00",
  );
});
