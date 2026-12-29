import assert from "node:assert/strict";
import { test } from "node:test";
import type { Locator } from "@playwright/test";
import { openApp, today } from "../helpers/app.ts";
import type { Rec } from "../../src/contracts/records.ts";
import { sampleGif } from "../../scripts/sample.ts";
import { pickDish } from "../helpers/household.ts";
import { extras, porridge } from "../fixtures/plan.ts";

test("Food date has a full phone row even with Today visible", async (t) => {
  const { page, navigate, button } = await openApp(t, {
    width: 320,
    touch: true,
  });
  await navigate("Health");
  await button("Food").click();
  const date = page.getByLabel("Food day");
  const before = button("Day before"),
    after = button("Day after");
  await before.click();
  await date.fill("2026-12-29");
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 820 });
    const field = await date.boundingBox(),
      left = await before.boundingBox(),
      right = await after.boundingBox(),
      recipes = await button("Recipes").boundingBox();
    assert.ok(field && left && right && recipes);
    assert.ok(
      field.width >= 160 &&
        field.height >= 44 &&
        left.width >= 44 &&
        right.width >= 44,
    );
    assert.ok(
      left.x + left.width <= field.x &&
        field.x + field.width <= right.x &&
        right.x + right.width <= width,
    );
    assert.ok(recipes.y >= field.y + field.height);
  }
  await after.click();
  assert.equal(await date.inputValue(), "2026-12-30");
});

test("a recipe is scaled, planned and eaten with a substitute", async (t) => {
  const {
    server,
    page,
    button,
    navigate,
    read,
    snapshot,
    drawer,
    recordsOf,
    send,
  } = await openApp(t, { width: 375 });
  const stranger = await server.join("stranger");
  await navigate("Health");
  await button("Food").click();
  const keep = drawer.getByRole("button", {
    name: "Save",
    exact: true,
  });
  const press = (name: string | RegExp) =>
    drawer.getByRole("button", { name }).click();
  await button("Recipes").click();
  await press("New recipe");
  await drawer.getByLabel("Recipe name").fill("Test porridge");
  const part = (n: number) =>
    drawer.getByRole("group", { name: "Ingredient " + n, exact: true });
  const fillPart = async (
    n: number,
    name: string,
    quantity: string,
    values: Record<string, string>,
  ) => {
    await part(n).getByLabel("Name").fill(name);
    await part(n).getByLabel("Quantity").fill(quantity);
    await part(n)
      .getByText(/^Nutrition for/)
      .click();
    for (const [label, value] of Object.entries(values))
      await part(n).getByLabel(label).fill(value);
  };
  await fillPart(1, "Oats", "50", {
    Calories: "190",
    Protein: "6.5",
    Carbohydrates: "33",
    "Fat (g)": "3.5",
    Fibre: "5",
  });
  await press("Add ingredient");
  // Fibre is left out, and stays unknown.
  await fillPart(2, "Milk", "200", {
    Calories: "124",
    Protein: "6.4",
    Carbohydrates: "9.6",
    "Fat (g)": "0",
  });
  await part(2).getByRole("combobox", { name: "Unit" }).selectOption("ml");
  await drawer.getByLabel("Instructions").fill("Simmer gently.");
  await page.setInputFiles('.clip input[type="file"]', {
    name: "stir.gif",
    mimeType: "image/gif",
    buffer: Buffer.from(sampleGif()),
  });
  await drawer.getByRole("button", { name: "Remove clip" }).waitFor();
  await keep.click();
  await press(/^Test porridge/);
  const facts = drawer.getByRole("table", { name: "Nutrition" });
  const fact = (name: string) =>
    facts.getByRole("row", { name: new RegExp("^" + name) }).innerText();
  assert.match(await fact("Calories"), /314 kcal/);
  await drawer.getByLabel("Portions").fill("2");
  await drawer.getByText("100 g", { exact: true }).waitFor();
  await drawer.getByText("400 ml", { exact: true }).waitFor();
  assert.match(await fact("Calories"), /314 kcal\s+628 kcal/);
  assert.match(await fact("Fat"), /3.5 g\s+7 g/);
  assert.match(await fact("Fibre"), /10 g\s+1 missing/);
  await drawer.getByRole("button", { name: "Pause clip" }).waitFor();
  await snapshot("recipe-375");
  const recipe = (await recordsOf("recipe"))[0];
  assert.equal(recipe.body.servings, 1);
  assert.equal(recipe.body.items[1].fibre, null);
  assert.equal(recipe.body.items[1].fat, 0);
  // Plan two portions, then eat them with another milk.
  // The portions chosen on the recipe come along, and stay on return.
  for (const [use, field] of [
    ["Log this", "Portions eaten"],
    ["Plan this", "Portions"],
  ]) {
    await press(use);
    const chosen = drawer.getByLabel(field, { exact: true });
    assert.equal(await chosen.inputValue(), "2", use);
    await drawer.getByText(/^628 kcal/).waitFor();
    await press("Cancel");
    await drawer
      .getByRole("heading", { name: "Ingredients for 2 portions" })
      .waitFor();
  }
  await press("Plan this");
  await drawer
    .getByRole("combobox", { name: "Meal", exact: true })
    .selectOption("Lunch");
  await drawer.getByLabel("Time").fill("13:00");
  await keep.click();
  await drawer.waitFor({ state: "hidden" });
  const plan = (await recordsOf("meal"))[0];
  assert.equal(plan.parent, recipe.id);
  assert.equal(plan.body.items[0].quantity, 100);
  await page.getByText(/Planned · 13:00 · 2 portions · Not logged/).waitFor();
  await page.locator(".foodCard .card", { hasText: "Planned" }).click();
  await press("Log with changes");
  await press("Substitute Milk");
  assert(
    await drawer
      .getByLabel("Name")
      .evaluate((el) => el === document.activeElement),
  );
  await drawer.getByLabel("Name").fill("Soy milk");
  await drawer.getByLabel("Quantity").fill("300");
  await drawer.getByText(/^Nutrition for/).click();
  await drawer.getByLabel("Calories").fill("120");
  await snapshot("substitute-375");
  // Another device saves meanwhile. The substitute stays typed.
  await send("track", {
    rev: (await read()).rev,
    changes: [{ ...recipe, body: { ...recipe.body, diet: "Vegan" } }],
  });
  await keep.click();
  await drawer.getByText(/^Conflict/).waitFor();
  assert.equal(await drawer.getByLabel("Name").inputValue(), "Soy milk");
  await keep.click();
  // Back to the plan that it was logged from.
  await drawer.getByRole("button", { name: "Log more" }).waitFor();
  await page.keyboard.press("Escape");
  await page.getByText("Soy milk instead of Milk").waitFor();
  const ate = (await recordsOf("food")).find((r) => r.parent === plan.id);
  assert(ate);
  assert.equal(ate.body.items[1].instead, "Milk");
  assert.equal(ate.body.items[1].protein, null);
  assert.deepEqual((await recordsOf("meal"))[0], plan);
  assert.deepEqual(
    (await recordsOf("recipe"))[0].body.items,
    recipe.body.items,
  );
  await page.locator(".foodCard .card", { hasText: "Planned" }).click();
  const change = drawer.getByRole("table", {
    name: "Planned against eaten",
  });
  assert.match(
    await change.getByRole("row", { name: /^Calories/ }).innerText(),
    /628 kcal\s+500 kcal\s+−128 kcal/,
  );
  assert.match(
    await change.getByRole("row", { name: /^Protein/ }).innerText(),
    /1 missing\s+Unknown/,
  );
  await page.keyboard.press("Escape");
  // Editing the recipe leaves both the plan and the log alone.
  await button("Recipes").click();
  await press(/^Test porridge/);
  await press("Edit recipe");
  await part(1).getByLabel("Quantity").fill("80");
  await keep.click();
  await drawer.getByText("80 g", { exact: true }).waitFor();
  await page.keyboard.press("Escape");
  assert.deepEqual((await recordsOf("meal"))[0], plan);
  // An archived log leaves the totals and can come back.
  await page.getByText("Soy milk instead of Milk").click();
  await press("Archive food");
  await page.getByText(/2 portions · Not logged/).waitFor();
  await page.getByText("Archived (1)").click();
  await page.getByRole("button", { name: "Restore Test porridge" }).click();
  await page.getByText("Soy milk instead of Milk").waitFor();
  // Everything the page can show, for the sizes below.
  await send("track", { rev: (await read()).rev, changes: extras(today) });
  await page.reload();
  for (const theme of ["light", "dark"])
    for (const width of [1320, 375]) {
      await page.setViewportSize({ width, height: 900 });
      await page.evaluate(
        (t) => (document.documentElement.dataset.theme = t),
        theme,
      );
      await navigate("Health");
      await button("Food").click();
      await page.getByText("Soy milk instead of Milk").waitFor();
      await page.getByText("Vitamin D3").first().waitFor();
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      assert.deepEqual(
        await page
          .locator(".career :is(button, input, summary):visible")
          .evaluateAll((all) =>
            all
              .filter((el) => {
                const { width, height } = el.getBoundingClientRect();
                return width < 44 || height < 44;
              })
              .map((el) => el.getAttribute("aria-label") || el.textContent),
          ),
        [],
      );
      await snapshot(`food-${theme}-${width}`);
    }
  assert(
    !(await server.read(stranger)).records?.some((r) =>
      ["recipe", "meal", "food", "drink", "supplement", "intake"].includes(
        r.kind,
      ),
    ),
  );
});

test("drinks, supplements and targets are counted apart", async (t) => {
  const { page, button, navigate, drawer } = await openApp(t, {
    width: 375,
  });

  await navigate("Health");
  await button("Food").click();
  const keep = drawer.getByRole("button", {
    name: "Save",
    exact: true,
  });

  // Drinks, electrolytes and supplements.
  const drinks = page.getByRole("region", {
    name: "Drinks and electrolytes",
  });
  await drinks.getByRole("button", { name: "Log drink" }).click();
  await keep.click();
  await drawer.getByRole("alert").waitFor();
  await drawer.getByLabel("Volume (ml)").fill("500");
  await drawer.getByLabel("Sodium (mg)").fill("300");
  await keep.click();
  await drinks.getByText("Sodium 300 mg.").waitFor();
  assert.equal(await drinks.getByText(/Potassium/).count(), 0);
  await drinks.getByRole("button", { name: /^Log again: Water/ }).click();
  const totals = page.getByRole("table", { name: "Day totals" });
  await totals.getByText("1000 ml").waitFor();
  const pills = page.getByRole("region", { name: "Supplements" });
  await pills.getByRole("button", { name: "Log supplement" }).click();
  await drawer.getByLabel("Supplement", { exact: true }).fill("Vitamin D3");
  await drawer.getByLabel("Quantity").fill("2");
  await keep.click();
  await pills.getByText(/2 tablets/).waitFor();
  await page.getByRole("button", { name: "Set targets" }).click();
  await drawer.getByLabel("Calories").fill("2100");
  await keep.click();
  await totals.getByText("2100 kcal").waitFor();
  assert.equal(await totals.getByText("Not set").count(), 5);
});

test("food added by hand keeps its amount when the portions change", async (t) => {
  const { page, button, navigate, read, drawer, recordsOf, send } =
    await openApp(t, {
      width: 375,
      records: [porridge],
    });

  await navigate("Health");
  await button("Food").click();
  const keep = drawer.getByRole("button", {
    name: "Save",
    exact: true,
  });
  const press = (name: string | RegExp) =>
    drawer.getByRole("button", { name }).click();
  // Food added by hand keeps its amount, before and after saving.
  const item = (r: Rec<"meal" | "food"> | undefined, name: string) => {
    const found = r?.body.items.find((i) => i.name === name);
    assert(found, name + " is missing");
    return found;
  };
  const said = drawer.getByText(/^\d+ kcal/);
  const same = async (kcal: string) =>
    assert.match(await said.innerText(), new RegExp("^" + kcal));
  const addToast = async () => {
    await press("Add food");
    const toast = drawer.getByRole("group", { name: /^Food/ });
    await toast.getByLabel("Name").fill("Toast");
    await toast.getByLabel("Quantity").fill("50");
    await toast.getByText(/^Nutrition for/).click();
    await toast.getByLabel("Calories").fill("135");
  };
  const card = (title: string) =>
    page.locator(".foodCard .card", { hasText: title });
  // A plan for this person alone, which is then changed.
  const planPorridge = async () => {
    await page.getByRole("button", { name: "+ Plan meal" }).click();
    await pickDish(drawer, "Test porridge");
    await keep.click();
    await drawer.waitFor({ state: "hidden" });
    await card("Test porridge").first().click();
    await press("Edit plan");
  };
  for (const planning of [false, true]) {
    const kind = planning ? "meal" : "food";
    const title = "Toast " + kind;
    const portions = drawer.getByLabel(
      planning ? "Portions" : "Portions eaten",
      { exact: true },
    );
    const saved = async () =>
      (await recordsOf(kind)).find((r) => r.body.title === title);
    if (planning) await planPorridge();
    else {
      await button("Recipes").click();
      await press(/^Test porridge/);
      await press("Log this");
    }
    await drawer.getByLabel("Title").fill(title);
    await addToast();
    await same("449");
    await portions.fill("2");
    await same("763");
    await portions.fill("1");
    await keep.click();
    if (planning) {
      await drawer.getByText("Planned: 1 portion").waitFor();
      await page.keyboard.press("Escape");
    }
    await drawer.waitFor({ state: "hidden" });
    const before = await saved();
    await card(title).click();
    if (planning) await press("Edit plan");
    await portions.fill("2");
    await same("763");
    await keep.click();
    if (!planning) await drawer.waitFor({ state: "hidden" });
    else await drawer.getByText("Planned: 2 portions").waitFor();
    if (planning) await page.keyboard.press("Escape");
    const after = await saved();
    assert.deepEqual(item(after, "Toast"), item(before, "Toast"));
    assert.equal(item(after, "Toast").quantity, 50);
    assert.equal(item(after, "Toast").protein, null);
    assert.equal(item(after, "Oats").quantity, 160);
    assert.equal(item(after, "Milk").fibre, null);
  }
  // The same holds for a log of a plan that has an added food.
  const plan = (await recordsOf("meal")).find(
    (r) => r.body.title === "Toast meal",
  );
  assert(plan);
  await card("Toast meal").first().click();
  await press("Log with changes");
  const eaten = drawer.getByLabel("Portions eaten");
  await eaten.fill("1");
  await same("449");
  await keep.click();
  await drawer.getByRole("button", { name: "Log more" }).waitFor();
  await page.keyboard.press("Escape");
  await page
    .locator(".foodCard .card", { hasText: "Toast meal" })
    .filter({ hasText: "Eaten" })
    .click();
  await same("449");
  await eaten.fill("2");
  await same("763");
  await press("Cancel");
  assert.deepEqual(
    (await recordsOf("meal")).find((r) => r.id === plan.id),
    plan,
  );
  // With no original ingredient left the record still knows its
  // recipe: Portions stays, and what was typed keeps its amount.
  const both = ["Oat drink", "Toast"];
  const fixed = async (portions: Locator) => {
    await same("235");
    await portions.fill("2");
    await same("235");
  };
  const strip = async () => {
    await press("Substitute Milk");
    const swap = drawer.getByRole("group", {
      name: "Instead of Milk",
    });
    await swap.getByLabel("Name").fill("Oat drink");
    await swap.getByLabel("Quantity").fill("200");
    await swap.getByText(/^Nutrition for/).click();
    await swap.getByLabel("Calories").fill("100");
    await press("Leave out Oats");
  };
  const spare = {
    ...plan,
    id: "spare-plan",
    body: { ...plan.body, title: "Spare plan", portions: 1 },
  };
  await send("track", { rev: (await read()).rev, changes: [spare] });
  await page.reload();
  await navigate("Health");
  await button("Food").click();
  for (const kind of ["meal", "food", "log"]) {
    const planning = kind === "meal";
    const title = "Bare " + kind;
    const portions = drawer.getByLabel(
      planning ? "Portions" : "Portions eaten",
      { exact: true },
    );
    const stored = async () =>
      (await recordsOf(planning ? "meal" : "food")).find(
        (r) => r.body.title === title,
      );
    if (kind === "log")
      await card("Spare plan")
        .first()
        .click()
        .then(() => press("Log with changes"));
    else if (planning) {
      await planPorridge();
      await addToast();
    } else {
      await button("Recipes").click();
      await press(/^Test porridge/);
      await press("Log this");
      await addToast();
    }
    await drawer.getByLabel("Title").fill(title);
    await strip();
    await fixed(portions);
    await portions.fill("1");
    await keep.click();
    if (planning) {
      await drawer.getByText("Planned: 1 portion").waitFor();
      await page.keyboard.press("Escape");
    } else if (kind === "log") {
      await drawer.getByRole("button", { name: "Log more" }).waitFor();
      await page.keyboard.press("Escape");
    }
    await drawer.waitFor({ state: "hidden" });
    const before = await stored();
    assert(before);
    assert.equal(before.body.origin, kind === "log" ? "plan" : "recipe");
    if (!planning)
      await card(title)
        .getByText(/1 portion /)
        .waitFor();
    await card(title).click();
    if (planning) await press("Edit plan");
    await fixed(portions);
    await keep.click();
    if (planning) {
      await drawer.getByText("Planned: 2 portions").waitFor();
      await page.keyboard.press("Escape");
    } else await drawer.waitFor({ state: "hidden" });
    const after = await stored();
    assert(after);
    assert.equal(after.body.portions, 2);
    assert.equal(after.body.origin, before.body.origin);
    for (const name of both)
      assert.deepEqual(item(after, name), item(before, name));
  }
});

test("targets are read, changed and archived for the day on screen", async (t) => {
  const { page, button, navigate, snapshot, drawer, recordsOf } = await openApp(
    t,
    {
      width: 375,
    },
  );

  await navigate("Health");
  await button("Food").click();
  const keep = drawer.getByRole("button", {
    name: "Save",
    exact: true,
  });
  const press = (name: string | RegExp) =>
    drawer.getByRole("button", { name }).click();
  await page.getByRole("button", { name: "Set targets" }).click();
  await drawer.getByLabel("Calories").fill("2100");
  await keep.click();
  const totals = page.getByRole("table", { name: "Day totals" });
  const dayField = page.getByLabel("Food day");
  const chosen = await dayField.inputValue();
  const past = (n: number) =>
    new Date(Date.parse(chosen) - n * 86400000).toISOString().slice(0, 10);
  const targets = async () =>
    Object.fromEntries(
      (await recordsOf("intake"))
        .filter((r) => !r.archived)
        .map((r) => [r.body.from, r.body.kcal]),
    );
  const change = page.getByRole("button", {
    name: /^(Set|Change) t/,
  });
  const calories = drawer.getByLabel("Calories");
  await dayField.fill(past(10));
  await change.click();
  assert.equal(await calories.inputValue(), "");
  assert.equal(await drawer.getByLabel("From").inputValue(), past(10));
  await drawer.getByText(/^Saving adds targets from/).waitFor();
  assert.equal(
    await drawer.getByRole("button", { name: /^Archive/ }).count(),
    0,
  );
  await calories.fill("1900");
  await keep.click();
  await totals.getByText("1900 kcal").waitFor();
  await dayField.fill(past(5));
  await change.click();
  assert.equal(await calories.inputValue(), "1900");
  await drawer.getByText(/^Saving adds targets from/).waitFor();
  // The start date decides which record changes.
  await drawer.getByLabel("From").fill(past(10));
  await drawer.getByText(/^Saving changes the targets from/).waitFor();
  await snapshot("targets-375");
  await drawer.getByLabel("From").fill(past(5));
  await calories.fill("2000");
  await keep.click();
  await totals.getByText("2000 kcal").waitFor();
  assert.deepEqual(await targets(), {
    [past(10)]: 1900,
    [past(5)]: 2000,
    [chosen]: 2100,
  });
  await change.click();
  await press(/^Archive targets from/);
  await totals.getByText("1900 kcal").waitFor();
  assert.deepEqual(await targets(), {
    [past(10)]: 1900,
    [chosen]: 2100,
  });
  await dayField.fill(chosen);
  await totals.getByText("2100 kcal").waitFor();
});
