// What changed elsewhere arrives when someone comes back to the page, and ticks
// are saved in the order they were made.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Item } from "../../src/contracts/plan.ts";
import type { Rec } from "../../src/contracts/records.ts";
import { on, openApp, today, type App, unfold } from "../helpers/app.ts";
import {
  dishesOf,
  homeOf,
  openTwo,
  sharePorridge,
} from "../helpers/household.ts";

const task = (id: string, title: string): Item => ({
  ...{ id, title, area: "Life", date: today, time: "" },
  ...{ note: "", status: "Pending" },
});
const two = [task("a", "Pay rent"), task("b", "Call the bank")];
const sleep: Rec<"sleep"> = {
  ...{ kind: "sleep", id: "sleep-" + on(-1), parent: null, archived: false },
  body: {
    ...{ day: on(-1), minutes: 480, bed: "23:00", wake: "07:00" },
    ...{ quality: 4, note: "" },
  },
};

// As when a phone is unlocked with the app in front.
const comeBack = (page: App["page"]) =>
  page.evaluate(() => {
    document.dispatchEvent(new Event("visibilitychange"));
    dispatchEvent(new Event("focus"));
  });
const asked = (page: App["page"]) => {
  const paths: string[] = [];
  page.on("request", (r) => paths.push(new URL(r.url()).pathname));
  return paths;
};
const slow = (page: App["page"], path: string, ms: number) =>
  page.route("**/" + path, async (route) => {
    await new Promise((done) => setTimeout(done, ms));
    await route.continue();
  });
const statusOf = async (app: App, id: string) =>
  (await app.itemsOf()).find((i) => i.id === id)!.status;
const until = async (check: () => Promise<boolean>) => {
  for (let i = 0; i < 40; i++) {
    if (await check()) return;
    await new Promise((done) => setTimeout(done, 100));
  }
  assert.fail("it never happened");
};
const pressed = (app: App, title: string, is: boolean) =>
  app.agenda
    .locator(`[aria-label="Toggle ${title}"][aria-pressed="${is}"]`)
    .waitFor();

test("coming back to the page shows what changed elsewhere, and reads nothing otherwise", async (t) => {
  const app = await openApp(t, { items: two });
  const { page, agenda, elsewhere } = app;
  // Today asks for the applications once, when it opens.
  await page.waitForLoadState("networkidle");
  const paths = asked(page);
  await comeBack(page);
  await until(async () => paths.includes("/revision"));
  await page.waitForTimeout(300);
  assert.deepEqual([...new Set(paths)], ["/revision"]);
  await elsewhere((items) => ({ ...items[0], title: "Pay the rent" }));
  await comeBack(page);
  await agenda.getByText("Pay the rent").first().waitFor();
});

test("a form that is open keeps its text when the page comes back", async (t) => {
  const app = await openApp(t, { items: two });
  const { page, agenda, button, elsewhere, itemsOf } = app;
  await agenda.locator("#entry-a").click();
  await button("Edit block").click();
  await unfold(page, "More options");
  await page.getByLabel("Notes").fill("By card");
  await elsewhere((items) => ({ ...items[0], note: "In cash" }));
  await comeBack(page);
  await page.waitForTimeout(500);
  assert.equal(await page.getByLabel("Notes").inputValue(), "By card");
  // The newer note is not replaced without a word.
  await button("Save").click();
  await page
    .getByRole("alert")
    .getByText(/also changed elsewhere/)
    .waitFor();
  assert.equal((await itemsOf()).find((i) => i.id === "a")!.note, "In cash");
});

test("a tick goes through when only something else changed elsewhere", async (t) => {
  const app = await openApp(t, { items: two });
  const { page, agenda, read, send } = app;
  await send("track", { rev: (await read()).rev, changes: [sleep] });
  await agenda.getByLabel("Toggle Pay rent").click();
  await until(async () => (await statusOf(app, "a")) === "Done");
  await page.getByText("Saved", { exact: true }).waitFor();
  assert.equal(await page.getByRole("alert").count(), 0);
});

test("a tick never replaces a newer change of the same item", async (t) => {
  const app = await openApp(t, { items: two });
  const { page, agenda, elsewhere, itemsOf } = app;
  // A tap waits until the cards stand still. It has to come before the page
  // itself asks for news.
  await page.evaluate(() =>
    Promise.all(
      document.getAnimations().map((a) => a.finished.catch(() => {})),
    ),
  );
  await elsewhere((items) => ({ ...items[0], status: "Skipped", note: "No" }));
  await agenda.getByLabel("Toggle Pay rent").click();
  await page
    .getByRole("alert")
    .getByText(/^Conflict/)
    .waitFor();
  const now = (await itemsOf()).find((i) => i.id === "a")!;
  assert.deepEqual([now.status, now.note], ["Skipped", "No"]);
  await pressed(app, "Pay rent", false);
  // It was seen now, so the next tick counts.
  await agenda.getByLabel("Toggle Pay rent").click();
  await until(async () => (await statusOf(app, "a")) === "Done");
  assert.equal((await itemsOf()).find((i) => i.id === "a")!.note, "No");
});

test("a second tick while the first is saving is not lost", async (t) => {
  const app = await openApp(t, { items: two });
  const { page, agenda } = app;
  await slow(page, "save", 500);
  await agenda.getByLabel("Toggle Pay rent").click();
  await agenda.getByLabel("Toggle Call the bank").click();
  // Both show at once.
  await pressed(app, "Pay rent", true);
  await pressed(app, "Call the bank", true);
  assert.equal(await statusOf(app, "a"), "Pending");
  await until(async () => (await statusOf(app, "b")) === "Done");
  assert.equal(await statusOf(app, "a"), "Done");
  // The last tap on one item is the one that counts.
  await agenda.getByLabel("Toggle Pay rent").click();
  await agenda.getByLabel("Toggle Pay rent").click();
  await agenda.getByLabel("Toggle Pay rent").click();
  await pressed(app, "Pay rent", false);
  await page.getByText("Saved", { exact: true }).waitFor();
  await until(async () => (await statusOf(app, "a")) === "Pending");
  await page.waitForTimeout(1800);
  assert.equal(await statusOf(app, "a"), "Pending");
  assert.equal(await page.getByRole("alert").count(), 0);
});

test("a tick that fails goes back and says so, and the next one still lands", async (t) => {
  const app = await openApp(t, { items: two });
  const { page, agenda } = app;
  let calls = 0;
  await page.route("**/save", async (route) => {
    await new Promise((done) => setTimeout(done, 300));
    if (++calls === 1) return route.fulfill({ status: 500 });
    await route.continue();
  });
  await agenda.getByLabel("Toggle Pay rent").click();
  await agenda.getByLabel("Toggle Call the bank").click();
  await until(async () => (await statusOf(app, "b")) === "Done");
  await pressed(app, "Pay rent", false);
  await pressed(app, "Call the bank", true);
  assert.equal(await statusOf(app, "a"), "Pending");
  await page
    .getByRole("alert")
    .getByText(/^Save failed/)
    .waitFor();
});

test("Today shows the partner's change of a shared meal on coming back", async (t) => {
  const [mine, theirs] = await openTwo(t);
  await sharePorridge(mine, theirs);
  const meals = mine.page.getByRole("region", { name: "Meals" });
  await meals.waitFor();
  const [dinner] = await dishesOf(theirs);
  const { id, rev } = await homeOf(theirs);
  const { author: _, ...change } = dinner;
  await theirs.send("share", {
    ...{ home: id, rev },
    changes: [{ ...change, body: { ...change.body, title: "Late soup" } }],
  });
  await comeBack(mine.page);
  await meals.getByText("Late soup").waitFor();
});

test("a failure that arrives late is not shown in another form", async (t) => {
  const { page, drawer, button, navigate } = await openApp(t);
  await navigate("Health");
  await button("Food").click();
  let answer = () => {};
  const held = new Promise<void>((done) => (answer = done));
  await page.route("**/track", async (route) => {
    await held;
    await route.fulfill({ status: 500 });
  });
  const save = drawer.getByRole("button", { name: "Save", exact: true });
  await button("+ Log drink").click();
  await drawer.getByLabel("Volume (ml)").fill("500");
  await save.click();
  await page.keyboard.press("Escape");
  await drawer.waitFor({ state: "hidden" });
  await button("+ Log supplement").click();
  await drawer.getByLabel("Supplement", { exact: true }).fill("Iron");
  answer();
  await page
    .locator(".topbar")
    .getByText(/^Save failed/)
    .first()
    .waitFor({ state: "attached" });
  assert.equal(await drawer.getByText(/^Save failed/).count(), 0);
  // One that belongs to this form is shown in it, and not in the next one.
  await save.click();
  await drawer.getByText(/^Save failed/).waitFor();
  await page.keyboard.press("Escape");
  await page
    .getByRole("alertdialog", { name: "Discard changes?" })
    .getByRole("button", { name: "Discard" })
    .click();
  await drawer.waitFor({ state: "hidden" });
  await button("+ Log drink").click();
  await drawer.getByLabel("Volume (ml)").waitFor();
  assert.equal(await drawer.getByText(/^Save failed/).count(), 0);
});
