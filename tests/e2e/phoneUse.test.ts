// What the owner asked for after using it on a phone.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Item } from "../../src/contracts/plan.ts";
import { on, openApp, today } from "../helpers/app.ts";

const idea = (id: string, title: string, over: Partial<Item> = {}): Item => ({
  ...{ id, title, note: "Keep this", status: "Pending" },
  ...{ date: "", time: "", area: "Life", ...over },
});

test("a captured idea is on today with one tap", async (t) => {
  const app = await openApp(t, { width: 390 });
  const { page, agenda, button, navigate, itemsOf } = app;
  const words = page.getByRole("textbox", { name: "Quick capture" });
  const shortcuts = page.getByRole("navigation", { name: "Shortcuts" });
  const capture = async (text: string, where: string) => {
    await shortcuts.getByRole("button", { name: "Capture" }).click();
    await words.fill(text);
    assert((await words.boundingBox())!.width > 340);
    await app.snapshot("capture");
    await button(where).click();
    await words.waitFor({ state: "hidden" });
  };
  await capture("Call the plumber", "Add to today");
  await page.getByText("Call the plumber is on today.").waitFor();
  const row = agenda.getByRole("article").filter({ hasText: "plumber" });
  await row.getByText("Anytime").waitFor();
  const [saved] = await itemsOf();
  assert.deepEqual([saved.date, saved.area], [today, "Planner"]);

  // Or later, from the Inbox itself.
  await capture("Book tickets", "Save to inbox");
  await page.getByText("Saved to Inbox.").waitFor();
  await button("More").click();
  await page.getByRole("button", { name: "Inbox 1" }).click();
  assert.deepEqual(await app.smallTargets(".toToday"), []);
  await app.snapshot("inbox");
  const add = button("Add to today: Book tickets");
  await add.click();
  await page.getByText("Book tickets is on today.").waitFor();
  assert.equal(await add.count(), 0);
  // Undo puts it back where it was.
  await button("Undo").click();
  await add.click();
  await button("Undo").waitFor();
  await navigate("Today");
  await agenda.getByText("Book tickets").waitFor();
  await agenda.getByText("0 of 2 complete").waitFor();
});

test("every open entry can come to today from where it is shown", async (t) => {
  const app = await openApp(t, {
    width: 390,
    items: [
      idea("a", "Undated"),
      idea("b", "Tomorrow", { date: on(1), time: "18:15" }),
      idea("c", "Yesterday", { date: on(-1) }),
      idea("d", "In the form", { area: "Life" }),
      idea("e", "Found by search", { date: on(40) }),
      idea("f", "Finished", { status: "Done" }),
      idea("g", "In its details", { date: on(2) }),
    ],
  });
  const { page, agenda, drawer, button, navigate, itemsOf } = app;
  const told = (title: string) =>
    page.getByText(title + " is on today.").waitFor();
  const add = (title: string) => button("Add to today: " + title).click();
  await page.getByText("Unfinished from earlier").click();
  await add("Yesterday");
  await told("Yesterday");
  assert.equal(await button("Add to today: Yesterday").count(), 0);

  await navigate("Planner");
  await page
    .locator("details")
    .filter({ hasText: "Unscheduled" })
    .locator("summary")
    .click();
  await add("Undated");
  await told("Undated");
  await add("Tomorrow");
  await told("Tomorrow");
  await agenda.getByRole("button", { name: /^In its details/ }).click();
  await drawer.getByRole("button", { name: /^Add to today/ }).click();
  await drawer.waitFor({ state: "hidden" });
  await told("In its details");

  await button("Search").click();
  await page.getByRole("searchbox").fill("Found");
  await add("Found by search");
  await told("Found by search");

  // The form saves what was typed as well.
  await button("More").click();
  await page.getByRole("button", { name: "Life", exact: true }).click();
  assert.equal(await button("Add to today: Finished").count(), 0);
  await page.getByRole("button", { name: /^In the form/ }).click();
  await page.getByLabel("Time", { exact: true }).fill("07:30");
  await app.snapshot("form-add-to-today");
  await button("Add to today").click();
  await told("In the form");

  await navigate("Today");
  await agenda.getByText("0 of 6 complete").waitFor();
  const kept = (await itemsOf()).map((i) => [i.id, i.date, i.time, i.note]);
  assert.deepEqual(kept.sort(), [
    ["a", today, "", "Keep this"],
    ["b", today, "18:15", "Keep this"],
    ["c", today, "", "Keep this"],
    ["d", today, "07:30", "Keep this"],
    ["e", today, "", "Keep this"],
    ["g", today, "", "Keep this"],
  ]);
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
  await page
    .locator("details")
    .filter({ hasText: "Unscheduled" })
    .locator("summary")
    .click();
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
      // Words that pass under it are blurred, or hidden where it is solid, so
      // they never mix with its own.
      const { backdropFilter, backgroundColor } = getComputedStyle(
        el,
        "::before",
      );
      return { top, bottom, cover: backdropFilter + " " + backgroundColor };
    });
  await agenda.getByText("Entry 29").waitFor();
  const first = await bar();
  assert.equal(first.top, 0);
  assert(first.bottom <= 72);
  const solid = /^none rgb\(/;
  const blurred = /^blur\(\d\dpx\)/;
  for (const [theme, dark, covers] of [
    ["dark", "Black", solid],
    ["dark", "Evening", blurred],
    ["dark", "Sunset", blurred],
    ["light", "Black", blurred],
  ] as const) {
    await page.evaluate(
      (chosen) => {
        Object.assign(document.documentElement.dataset, chosen);
        document.querySelector("main")!.scrollTo(0, 700);
      },
      { theme, dark },
    );
    const { top, bottom, cover } = await bar();
    assert.deepEqual([top, bottom], [0, first.bottom]);
    assert.match(cover, covers);
    await app.snapshot("header-" + theme + "-" + dark);
  }
  // What a save answers is in the header, wherever the page is.
  await button("Toggle Entry 20").click();
  const saved = page.locator(".topbar [role=status]", { hasText: "Saved" });
  await saved.waitFor();
  assert((await saved.boundingBox())!.y < first.bottom);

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
    await page.evaluate(() => document.querySelector("main")!.scrollTo(0, 500));
    assert.equal((await bar()).top, 0, view);
  }
});

test("what is saved or fails is told without covering a control", async (t) => {
  const long = "A long title of a task ".repeat(8).trim();
  const app = await openApp(t, {
    width: 390,
    items: [idea("a", "Pay rent", { date: today }), idea("b", long)],
  });
  const { page, button, navigate } = app;
  const covered = () =>
    page.evaluate(() => {
      const box = document.querySelector(".feedback")!;
      const { left, right, top, bottom } = box.getBoundingClientRect();
      const bar = document.querySelector(".topbar")!.getBoundingClientRect();
      const under = [...document.querySelectorAll("button, input, select")]
        .filter((el) => !box.contains(el) && el.checkVisibility())
        .filter((el) => {
          const at = el.getBoundingClientRect();
          return (
            Math.min(right, at.right) - Math.max(left, at.left) > 1 &&
            Math.min(bottom, at.bottom) - Math.max(top, at.top) > 1
          );
        })
        .map((el) => el.textContent);
      // Whether it is inside the header, and all of it can be read.
      const fits =
        top >= bar.top &&
        bottom <= bar.bottom &&
        box.scrollHeight <= box.clientHeight + 1;
      return { under, fits, height: Math.round(bar.height) };
    });
  const look = async (name: string) => {
    for (const width of [375, 390, 851, 1000, 1101, 1319, 1320]) {
      await page.setViewportSize({ width, height: 844 });
      const height = width <= 850 ? 54 : 64;
      assert.deepEqual(
        await covered(),
        { under: [], fits: true, height },
        name + " at " + width,
      );
      if (![375, 1000, 1319].includes(width))
        await app.snapshot("told-" + name + "-" + width);
    }
    await page.setViewportSize({ width: 390, height: 844 });
  };
  await button("Toggle Pay rent").click();
  await page.getByRole("status").getByText("Saved").waitFor();
  await look("saved");
  await navigate("Planner");
  await page
    .locator("details")
    .filter({ hasText: "Unscheduled" })
    .locator("summary")
    .click();
  await button("Add to today: " + long).click();
  await button("Undo").waitFor();
  await look("undo");
  assert.deepEqual(await app.smallTargets(".feedback button"), []);
  await page.route("**/save", (route) => route.fulfill({ status: 409 }), {
    times: 1,
  });
  await button("Undo").click();
  await page
    .getByRole("alert")
    .getByText(/^Conflict/)
    .waitFor();
  await look("error");
});
