// Typed work is only thrown away after a yes.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Item } from "../../src/contracts/plan.ts";
import { on, openApp, today, type App } from "../helpers/app.ts";

const rent: Item = {
  ...{ id: "a", title: "Pay rent", area: "Life", date: today },
  ...{ time: "10:00", note: "", status: "Pending" },
};
const question = (page: App["page"]) => {
  const box = page.getByRole("alertdialog", { name: "Discard changes?" });
  const press = async (name: string) => {
    await box.getByRole("button", { name }).click();
    await page.locator(".unsaved").waitFor({ state: "detached" });
  };
  return { box, press };
};

test("closing a changed drawer asks first, an unchanged one just closes", async (t) => {
  const app = await openApp(t, { width: 375 });
  const { page, drawer, button, navigate, recordsOf } = app;
  const { box, press } = question(page);
  await navigate("Learn");
  const open = () => button("+ New topic").click();
  const cancel = drawer.getByRole("button", { name: "Cancel", exact: true });
  const close = drawer.getByRole("button", { name: "Close details" });
  const title = drawer.getByLabel("Term or topic");
  for (const leave of [
    () => page.keyboard.press("Escape"),
    () => cancel.click(),
    () => close.click(),
  ]) {
    await open();
    await leave();
    await drawer.waitFor({ state: "hidden" });
    // Typing it and taking it back is no change either.
    await open();
    await title.fill("Heaps");
    await title.fill("");
    await leave();
    await drawer.waitFor({ state: "hidden" });

    await open();
    await title.fill("Heaps");
    await leave();
    await box.waitFor();
    assert.deepEqual(await app.smallTargets("[role=alertdialog] button"), []);
    await app.snapshot("discard-changes");
    // The safe answer has the focus, and Escape gives it too.
    assert.equal(
      await page.evaluate(() => document.activeElement?.textContent),
      "Keep editing",
    );
    await page.keyboard.press("Escape");
    await box.waitFor({ state: "hidden" });
    assert.equal(await title.inputValue(), "Heaps");
    await leave();
    await press("Keep editing");
    assert.equal(await title.inputValue(), "Heaps");
    await leave();
    await press("Discard");
    await drawer.waitFor({ state: "hidden" });
  }
  // However often Escape is pressed.
  await open();
  await title.fill("Heaps");
  for (let burst = 0; burst < 4; burst++) {
    for (let i = 0; i < 7; i++) await page.keyboard.press("Escape");
    assert.equal(await title.inputValue(), "Heaps");
    if (await box.isVisible()) await press("Keep editing");
  }
  await drawer.getByLabel("Subject").fill("DSA");
  await drawer.getByRole("button", { name: "Save", exact: true }).click();
  await drawer.waitFor({ state: "hidden" });
  assert.equal(await box.count(), 0);
  assert.equal((await recordsOf("topic")).length, 1);
});

test("a click beside a changed drawer asks too, also after a failed save", async (t) => {
  const { page, drawer, button, navigate } = await openApp(t);
  const { box, press } = question(page);
  await navigate("Health");
  await button("Food").click();
  await button("+ Log drink").click();
  const volume = drawer.getByLabel("Volume (ml)");
  await volume.fill("500");
  await page.route("**/track", (route) => route.fulfill({ status: 503 }));
  await drawer.getByRole("button", { name: "Save", exact: true }).click();
  await drawer.getByText(/^Save failed/).waitFor();
  await page.mouse.click(20, 300);
  await press("Keep editing");
  assert.equal(await volume.inputValue(), "500");
  await page.mouse.click(20, 300);
  await press("Discard");
  await drawer.waitFor({ state: "hidden" });
  assert.equal(await box.count(), 0);
});

test("a changed entry is kept when another area is tapped", async (t) => {
  const { page, agenda, drawer, button, navigate, itemsOf } = await openApp(t, {
    width: 375,
    items: [rent],
  });
  const { box, press } = question(page);
  const title = page.getByLabel("Title", { exact: true });
  const area = page
    .getByRole("navigation", { name: "Shortcuts" })
    .getByRole("button", { name: "Planner" });
  const edit = async () => {
    await agenda.getByText("Pay rent").click();
    await button("Edit block").click();
    await title.waitFor();
  };
  await edit();
  await area.click();
  await title.waitFor({ state: "hidden" });
  assert.equal(await box.count(), 0);
  await navigate("Today");

  await edit();
  await title.fill("Pay rent and water");
  await area.click();
  await press("Keep editing");
  assert.equal(await title.inputValue(), "Pay rent and water");
  await button("Cancel").click();
  await press("Keep editing");
  // Leaving the page altogether has the question of the browser.
  const asked = page.waitForEvent("dialog");
  await page.evaluate(() => setTimeout(() => location.reload()));
  const dialog = await asked;
  assert.equal(dialog.type(), "beforeunload");
  await dialog.dismiss();
  assert.equal(await title.inputValue(), "Pay rent and water");

  // Spaces alone are no title, and the field says so.
  await title.fill("   ");
  await button("Save").click();
  assert.equal(
    await title.getAttribute("title"),
    "A title needs more than spaces.",
  );
  assert(
    await title.evaluate((el: HTMLInputElement) => el.validity.patternMismatch),
  );
  await title.fill("Pay rent and water");
  await button("Save").click();
  await title.waitFor({ state: "hidden" });
  assert.equal(await box.count(), 0);
  assert.equal((await itemsOf())[0].title, "Pay rent and water");
  await agenda.getByText("Pay rent and water").click();
  await button("Edit block").click();
  await title.fill("Else");
  await area.click();
  await press("Discard");
  await page.getByRole("heading", { name: "Planner", level: 1 }).waitFor();
  assert.equal((await itemsOf())[0].title, "Pay rent and water");
  assert.equal(await drawer.count(), 0);
});

test("a check-in moved to another day keeps what was typed", async (t) => {
  const { page, drawer, button, navigate, recordsOf } = await openApp(t, {
    records: [
      {
        ...{ kind: "checkin", id: "checkin-" + on(-2), parent: null },
        archived: false,
        body: {
          ...{ day: on(-2), kg: 71, life: 40 },
          ...{ foodComplete: true, dayType: "" },
        },
      },
    ],
  });
  const { box, press } = question(page);
  await navigate("Progress");
  await button("+ Daily check-in").click();
  const date = drawer.getByLabel("Check-in date");
  const weight = drawer.getByLabel("Weight (kg)");
  const project = drawer.getByLabel("Personal project complete (%)");
  await weight.fill("72.4");
  await date.fill(on(-1));
  await weight.waitFor();
  assert.equal(await weight.inputValue(), "72.4");
  // That day has one, which would take the place of what is typed.
  await date.fill(on(-2));
  await press("Keep editing");
  assert.equal(await date.inputValue(), on(-1));
  assert.equal(await weight.inputValue(), "72.4");
  await date.fill(on(-2));
  await press("Discard");
  await drawer.getByRole("form").waitFor();
  assert.equal(await weight.inputValue(), "71");
  // Only what was typed moves on, not what the other day had.
  await weight.fill("70");
  await date.fill(on(-3));
  await page.waitForFunction(
    () => document.querySelector<HTMLInputElement>("[name=life]")?.value === "",
  );
  assert.equal(await weight.inputValue(), "70");
  assert.equal(await project.inputValue(), "");
  await page.keyboard.press("Escape");
  await press("Keep editing");
  await drawer.getByRole("button", { name: "Save", exact: true }).click();
  await drawer.waitFor({ state: "hidden" });
  assert.equal(await box.count(), 0);
  const saved = await recordsOf("checkin");
  assert.deepEqual(
    saved.map((r) => [r.body.day, r.body.kg, r.body.life]).sort(),
    [
      [on(-3), 70, null],
      [on(-2), 71, 40],
    ],
  );
});

// Also the longest day type is read in full.
test("the days of Planner share one line with their type, and the title with the search", async (t) => {
  const { page, button, navigate, snapshot } = await openApp(t, { width: 375 });
  await navigate("Planner");
  for (const width of [375, 390, 320]) {
    await page.setViewportSize({ width, height: 800 });
    const search = await button("Search").boundingBox();
    const mode = await page.getByLabel("Day type").boundingBox();
    const title = await page.locator("main h1").boundingBox();
    const day = await page.locator(".dayNav").boundingBox();
    assert(search && mode && title && day);
    const middle = (box: { y: number; height: number }) =>
      box.y + box.height / 2;
    assert(Math.abs(middle(search) - middle(title)) < 6, `title at ${width}`);
    assert(Math.abs(middle(day) - middle(mode)) < 4, `days at ${width}`);
    const text = await page.getByLabel("Day type").evaluate((el) => {
      const style = getComputedStyle(el);
      const pen = document.createElement("canvas").getContext("2d")!;
      pen.font = style.font;
      const room =
        parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
      return pen.measureText("Recovery").width - (el.clientWidth - room);
    });
    assert(text < 0, "cut off at " + width);
    await snapshot("planner-tools-" + width);
  }
  // Another day adds a way back, and the line still holds.
  await page.getByLabel("Day", { exact: true }).fill(on(3));
  await button("Back to today").waitFor();
  for (const width of [375, 320]) {
    await page.setViewportSize({ width, height: 800 });
    const day = await page.locator(".dayNav").boundingBox();
    const mode = await page.getByLabel("Day type").boundingBox();
    assert(day && mode);
    assert(
      Math.abs(day.y + day.height / 2 - mode.y - mode.height / 2) < 4,
      `at ${width}`,
    );
    await snapshot("planner-other-day-" + width);
  }
});
