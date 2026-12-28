// What the other buttons look like while one of them saves, frame by frame.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Locator, Page } from "@playwright/test";
import { weekday } from "../../web/shared/dates.ts";
import { today } from "../helpers/app.ts";
import { hold, openTwo, sharePorridge } from "../helpers/household.ts";

// Notes each look that a control has in any frame, by its name.
const watch = (page: Page) =>
  page.evaluate(() => {
    const seen = new Map<Element, { name: string; all: string[] }>();
    const look = () => {
      const top = document.querySelector("dialog[open]") ?? document.body;
      for (const el of top.querySelectorAll<HTMLElement>(
        "button, label.addPhoto, [type=checkbox]",
      )) {
        if (!el.checkVisibility({ opacityProperty: false })) continue;
        const name =
          el.getAttribute("aria-label") ||
          el.textContent ||
          el.closest("li")?.textContent ||
          "";
        const s = getComputedStyle(el);
        const now = [
          ...[s.color, s.backgroundColor, s.opacity, s.outlineStyle],
          ...[s.textDecorationLine, s.paddingLeft, s.borderColor],
        ].join(" ");
        const one = seen.get(el) ?? { name, all: [] };
        if (!one.all.includes(now)) one.all.push(now);
        seen.set(el, one);
      }
      if (running) requestAnimationFrame(look);
    };
    let running = true;
    look();
    (window as any).stopWatch = () => {
      running = false;
      return Object.fromEntries(
        [...seen.values()]
          .filter(({ all }) => all.length > 1)
          .map(({ name, all }) => [name, all]),
      );
    };
  });
const changed = (page: Page): Promise<Record<string, string[]>> =>
  page.evaluate(() => (window as any).stopWatch());

test("a tap changes the look of no other button, also after its row changes", async (t) => {
  const [mine, theirs] = await openTwo(t, [], true);
  await sharePorridge(mine, theirs);
  const { page, drawer, tap } = mine;
  assert(await page.evaluate(() => matchMedia("(hover: none)").matches));
  const wrong: Record<string, unknown> = {};
  // Taps while the save is held, and looks until well after it.
  const during = async (
    what: string,
    path: "track" | "share" | "tick",
    button: Locator,
    after: Locator,
    // What may look different: the tapped one.
    own?: RegExp,
  ) => {
    const slow = await hold(mine, path);
    await page.waitForTimeout(100);
    await watch(page);
    await button.tap();
    await slow.held;
    await page.waitForTimeout(150);
    await slow.release();
    await after.waitFor();
    await page.waitForTimeout(150);
    const others = Object.entries(await changed(page)).filter(
      ([name]) => !own?.test(name),
    );
    if (others.length) wrong[what] = Object.fromEntries(others);
  };
  await mine.openFood("Week");
  const now = page.getByRole("region", { name: weekday(today) });
  const undo = now.getByRole("button", { name: /^Undo log: Dinner/ });
  const log = now.getByRole("button", { name: /^Log food: Dinner/ });
  await during("log", "track", log, undo, /^Log food: Dinner/);
  await during("undo", "track", undo, log, /^Undo log: Dinner/);
  await during("log again", "track", log, undo, /^Log food: Dinner/);
  // In the dialog, where Undo stands above "Remove from plan".
  await now.getByRole("button", { name: /^Test porridge.*19:45/ }).tap();
  const undoHere = drawer.getByRole("button", { name: "Undo", exact: true });
  const logHere = drawer.getByRole("button", { name: "Log food" });
  const remove = drawer.getByRole("button", { name: "Remove from plan" });
  await remove.waitFor();
  await during("undo in the dialog", "track", undoHere, logHere, /^Undo/);
  await during("log in the dialog", "track", logHere, undo, /^Log/);
  await now.getByRole("button", { name: /^Test porridge.*19:45/ }).tap();
  await during("remove", "share", remove, now.getByText("Lunch"), /^Remove/);
  await tap("Groceries");
  const milk = mine.line("Milk").getByRole("checkbox");
  await during(
    "grocery",
    "tick",
    milk,
    page.getByText("1 of 2 bought"),
    /^Milk/,
  );

  // The list in Today.
  await tap("Week");
  await tap("Add a meal on " + weekday(today));
  await mine.dish().fill("Grill");
  await mine.more();
  await mine.press("+ Add ingredient");
  await drawer.getByLabel("Name", { exact: true }).fill("Chicken");
  await mine.press("+ Add ingredient");
  await drawer.getByLabel("Name", { exact: true }).nth(1).fill("Prawns");
  await mine.press("Save");
  await drawer.waitFor({ state: "hidden" });
  await mine.navigate("Today");
  const chicken = page
    .getByRole("region", { name: "To buy" })
    .locator("li", { hasText: "Chicken" });
  await during(
    "to buy",
    "tick",
    chicken.getByRole("checkbox"),
    chicken,
    /^Chicken/,
  );
  assert.deepEqual(wrong, {});
});
