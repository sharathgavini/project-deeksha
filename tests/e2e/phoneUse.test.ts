// What the owner asked for after using it on a phone.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Item } from "../../src/contracts/plan.ts";
import { on, openApp, today } from "../helpers/app.ts";

const idea = (id: string, title: string, over: Partial<Item> = {}): Item => ({
  ...{ id, title, note: "Keep this", status: "Pending" },
  ...{ date: "", time: "", area: "Life", ...over },
});

test("an entry without a day gets into today with one tap", async (t) => {
  const app = await openApp(t, {
    width: 390,
    items: [
      idea("a", "Call the plumber"),
      idea("b", "Book tickets"),
      idea("c", "A captured idea", { area: "Inbox" }),
    ],
  });
  const { page, agenda, drawer, button, navigate, itemsOf } = app;
  await navigate("Planner");
  await page.getByLabel("Day template").waitFor();
  await app.snapshot("add-to-today");
  assert.deepEqual(await app.smallTargets(".toToday"), []);
  await button("Add to today: Call the plumber").click();
  await agenda.getByText("Call the plumber").waitFor();
  assert.deepEqual(
    (await itemsOf()).find((i) => i.id === "a"),
    idea("a", "Call the plumber", { date: today }),
  );

  // From its details.
  await page.getByRole("button", { name: /^Book tickets/ }).click();
  await drawer.getByRole("button", { name: "Add to today" }).click();
  await drawer.getByText("18 Mar · Life").waitFor();
  await page.keyboard.press("Escape");

  // In the form it fills the date, and a time can follow.
  await button("More").click();
  await page.getByRole("button", { name: /^Inbox/ }).click();
  await page.getByRole("button", { name: /^A captured idea/ }).click();
  await button("Add to today").click();
  assert.equal(
    await page.getByLabel("Date", { exact: true }).inputValue(),
    today,
  );
  assert.equal(await button("Add to today").count(), 0);
  await page.getByLabel("Time", { exact: true }).fill("18:15");
  await button("Save").click();
  await page.getByLabel("Title").waitFor({ state: "hidden" });

  await navigate("Today");
  const row = (title: string) =>
    page.getByRole("article").filter({ hasText: title });
  await row("Call the plumber").getByText("Anytime").waitFor();
  await row("Book tickets").getByText("Anytime").waitFor();
  await row("A captured idea").getByText("18:15").waitFor();
});

test("a new entry starts with the day on screen", async (t) => {
  const { page, button, navigate } = await openApp(t, { width: 390 });
  const date = page.getByLabel("Date", { exact: true });
  await button("+ New entry").click();
  assert.equal(await date.inputValue(), today);
  await button("Cancel").click();
  await navigate("Planner");
  await page.getByLabel("Day", { exact: true }).fill(on(2));
  await button("+ New entry").click();
  assert.equal(await date.inputValue(), on(2));
  await date.fill("");
  await page.getByLabel("Title").fill("Someday");
  await button("Save").click();
  await button("Add to today: Someday").waitFor();
});

test("the header stays at the top while the page goes under it", async (t) => {
  const app = await openApp(t, {
    width: 390,
    items: Array.from({ length: 30 }, (_, i) =>
      idea("i" + i, "Entry " + i, { date: today }),
    ),
  });
  const { page, agenda, button, drawer, navigate } = app;
  const bar = () =>
    page.locator(".topbar").evaluate((el) => {
      const { top, bottom } = el.getBoundingClientRect();
      const { backgroundColor } = getComputedStyle(el);
      return { top, bottom, backgroundColor };
    });
  await agenda.getByText("Entry 29").waitFor();
  const first = await bar();
  assert.equal(first.top, 0);
  assert(first.bottom <= 72);
  for (const theme of ["dark", "light"]) {
    await page.evaluate((it) => {
      document.documentElement.dataset.theme = it;
      window.scrollTo(0, 700);
    }, theme);
    const { top, bottom, backgroundColor } = await bar();
    assert.deepEqual([top, bottom], [0, first.bottom]);
    assert.match(backgroundColor, /^rgb\(/);
    await app.snapshot("header-" + theme);
  }
  // What a save answers is in front of the page, clear of the header and tools.
  const saved = page.getByRole("status").filter({ hasText: "Saved" });
  await button("Toggle Entry 20").click();
  await saved.waitFor();
  const told = (await saved.boundingBox())!;
  assert(told.y >= first.bottom, "message at " + told.y);
  await page.evaluate(() => window.scrollTo(0, 0));
  const search = (await button("Search").boundingBox())!;
  const above = (await saved.boundingBox())!;
  assert(above.y >= search.y + search.height, "message over the search");

  // Going back by keyboard, what has the focus is never behind it.
  await button("Toggle Entry 20").focus();
  for (let i = 0; i < 24; i++) {
    await page.keyboard.press("Shift+Tab");
    const at = await page.evaluate(() => {
      const el = document.activeElement!;
      return el.closest("main")
        ? el.getBoundingClientRect().top
        : Number.MAX_VALUE;
    });
    assert(at >= first.bottom, "focus at " + at);
  }
  // A dialog is in front of it.
  await agenda.getByRole("button", { name: /^Entry 3 / }).click();
  await drawer.waitFor();
  assert(
    await page.evaluate(
      () => !!document.elementFromPoint(20, 20)?.closest("dialog"),
    ),
  );
  await page.keyboard.press("Escape");
  for (const view of ["Planner", "Progress"]) {
    await navigate(view);
    await page.evaluate(() => window.scrollTo(0, 500));
    assert.equal((await bar()).top, 0, view);
  }
});
