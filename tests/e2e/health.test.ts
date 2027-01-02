import assert from "node:assert/strict";
import { porridgeLog } from "../fixtures/plan.ts";
import { test } from "node:test";
import { dishField, openMore } from "../helpers/household.ts";
import { openApp, today } from "../helpers/app.ts";
import { sampleChanges, sampleTraining } from "../../scripts/sample.ts";

test("a recorded zero is not the same as nothing recorded", async (t) => {
  const { page, navigate, snapshot } = await openApp(t, {
    width: 375,
  });
  await navigate("Health");
  const trend = page.getByRole("region", { name: "Cycling distance" });
  // Nothing recorded yet is not zero. A phone leaves the empty card out.
  await page.getByRole("heading", { name: "Health", level: 1 }).waitFor();
  await trend.waitFor({ state: "hidden" });
  assert.equal(await trend.getByText(/0 km/).count(), 0);
  await page.getByRole("button", { name: "Rides", exact: true }).click();
  const drawerForm = page.getByRole("dialog");
  const logRide = async (km: string) => {
    await page.getByRole("button", { name: "Log ride" }).click();
    await drawerForm.getByLabel("Distance (km)").fill(km);
    await drawerForm.getByRole("button", { name: "Save", exact: true }).click();
  };
  await logRide("");
  await drawerForm.getByRole("alert").waitFor();
  await drawerForm.getByLabel("Distance (km)").fill("0");
  await drawerForm.getByRole("button", { name: "Save", exact: true }).click();
  await drawerForm.waitFor({ state: "hidden" });
  await page.getByRole("button", { name: "Overview", exact: true }).click();
  await trend.locator("li").getByText("0 km", { exact: true }).waitFor();
  // The other six days stay empty.
  const empty = trend.getByText("Not logged", { exact: true });
  await empty.first().waitFor();
  assert.equal(await empty.count(), 6);
  await snapshot("health-mobile");
});

test("food with unknown calories says so and stays readable", async (t) => {
  const { page, navigate, snapshot } = await openApp(t, { width: 375 });
  await navigate("Health");
  await page.getByRole("button", { name: "Food", exact: true }).click();
  const addMeal = page.getByRole("button", { name: "Log other food" });
  await addMeal.click();
  const meal = page.getByRole("dialog", { name: "Food" });
  await dishField(meal).fill("Breakfast drink");
  await openMore(meal);
  await meal.getByRole("button", { name: "+ Add ingredient" }).click();
  await meal.getByLabel("Name").fill("Oat milk");
  await meal.getByLabel("Quantity").fill("0");
  await meal.getByRole("combobox", { name: "Unit" }).selectOption("ml");
  const saveMeal = meal.getByRole("button", {
    name: "Save",
    exact: true,
  });
  await saveMeal.click();
  assert.equal(await meal.locator("input:invalid").count(), 1);
  await meal.getByLabel("Quantity").fill("125.5");
  await saveMeal.hover();
  const contrast = await saveMeal.evaluate((el) => {
    function luminance(rgb: string) {
      const [r, g, b] = rgb
        .match(/\d+/g)!
        .map((n) => Number(n) / 255)
        .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    }
    const style = getComputedStyle(el);
    const a = luminance(style.color),
      b = luminance(style.backgroundColor);
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  });
  assert(contrast >= 4.5, "Hovered meal action must remain readable");
  await snapshot("health-form");
  await saveMeal.click();
  const portion = page.getByText(/1 portion · calories unknown/);
  await portion.waitFor();
  assert(
    await portion.evaluate(
      (el) =>
        el.getBoundingClientRect().right <= innerWidth &&
        el.scrollWidth <= el.clientWidth,
    ),
  );
  assert(await addMeal.evaluate((el) => document.activeElement === el));
  await page.setViewportSize({ width: 1320, height: 900 });
  await snapshot("health-desktop");
  await page.getByRole("button", { name: "Health entries" }).click();
  await page.getByText("+ New entry").waitFor();
  await page.getByRole("button", { name: "Health overview" }).click();
  const foodToday = page.getByRole("region", { name: "Food today" });
  await foodToday.waitFor();
});

test("a missing demo flag changes nothing on screen", async (t) => {
  const { page, button, navigate } = await openApp(t, {
    records: [
      ...sampleChanges(today),
      {
        ...porridgeLog(today),
        body: { ...porridgeLog(today).body, dish: undefined, portions: 2 },
      },
    ],
  });

  await page.route("**/read", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      json: { ...(await response.json()), demo: false },
    });
  });
  await page.reload();
  await navigate("Health");
  // Training and food are real everywhere.
  await page.getByRole("region", { name: "Cycling distance" }).waitFor();
  await page.getByRole("region", { name: "Food today" }).waitFor();
  await button("Food").click();
  await page
    .getByText(/^Eaten.*2 portions/)
    .first()
    .waitFor();
  await navigate("Career");
  await page.getByRole("button", { name: /Northstar, Referral/ }).waitFor();
});

test("rows of every Health list end at one edge on a phone", async (t) => {
  const { page, button, navigate } = await openApp(t, {
    width: 375,
    touch: true,
    records: sampleTraining(today),
  });
  await navigate("Health");
  for (const tab of ["Sleep", "Rides"]) {
    await button(tab).click();
    await page.getByRole("heading", { name: tab, exact: true }).waitFor();
    const rows = await page
      .getByRole("table", { name: tab })
      .locator("tbody tr")
      .evaluateAll((all) =>
        all.map((row) => {
          const [title, main] = [...row.children].map((cell) =>
            cell.getBoundingClientRect(),
          );
          return {
            left: title.left,
            right: main.right,
            level: Math.abs(title.top - main.top) < 4,
          };
        }),
      );
    assert.ok(rows.length > 1, tab);
    for (const row of rows) assert.deepEqual(row, { ...rows[0], level: true });
  }
});
