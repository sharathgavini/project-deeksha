// Taking entries out and back, the days of Planner, what is still to do, and
// the day that Today shows.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Item } from "../../src/contracts/plan.ts";
import { on, openApp, today, type App, unfold } from "../helpers/app.ts";
import { routine } from "../../web/features/planner/schedule.ts";
import { shortDate } from "../../web/shared/dates.ts";
import { block } from "../fixtures/plan.ts";

const task = (id: string, title: string, date: string, more = {}): Item => ({
  ...{ id, title, area: "Life", date, time: "", note: "", status: "Pending" },
  ...more,
});
// A removed one of no day does not come with the account.
const saved = async (app: App, id: string) => {
  const list = await app.send("history", { view: "entries", removed: true });
  return [...(await app.itemsOf()), ...(list.items as Item[])].find(
    (i) => i.id === id,
  );
};
const dayOf = (page: App["page"]) => page.getByLabel("Day", { exact: true });
const group = (page: App["page"], name: string) =>
  page.locator("details").filter({ hasText: name });

test("a removed block can be undone, or restored later with its state", async (t) => {
  const app = await openApp(t, {
    width: 375,
    items: routine(today, "Normal").map((i) =>
      i.title === "Family time" ? { ...i, status: "Done" as const } : i,
    ),
  });
  const { page, agenda, button, drawer, navigate, snapshot } = app;
  const id = today + "-4";
  await agenda.getByText("1 of 7 complete").waitFor();
  const remove = async () => {
    await agenda.getByRole("button", { name: /^Family time/ }).click();
    await unfold(page, "More actions");
    await drawer.getByRole("button", { name: "Remove", exact: true }).click();
    await page.getByText("Family time removed.").waitFor();
  };
  await remove();
  await drawer.waitFor({ state: "detached" });
  await agenda.getByText("0 of 6 complete").waitFor();
  await snapshot("removed-undo");
  assert.deepEqual(await app.smallTargets(".feedback button"), []);
  assert.equal((await saved(app, id))?.removed, today);
  await button("Undo").click();
  await agenda.getByText("1 of 7 complete").waitFor();
  assert.equal(await button("Undo").count(), 0);
  assert.equal((await saved(app, id))?.removed, undefined);

  await remove();
  // The template does not make it again.
  await navigate("Planner");
  await button("Templates").click();
  await page.getByText(/No missing entries/).waitFor();
  assert.equal(await agenda.getByText("Family time").count(), 0);
  await button("Removed entries").click();
  const list = page.getByRole("region", { name: "Removed entries" });
  await list.getByText("Life · Done · Removed " + shortDate(today)).waitFor();
  await snapshot("removed-list");
  await button("Restore Family time").click();
  await list.getByText("No removed entries.").waitFor();
  await navigate("Today");
  await agenda.getByText("1 of 7 complete").waitFor();
  assert.equal((await saved(app, id))?.status, "Done");
  await remove();
  await navigate("Planner");
  await button("Removed entries").click();
  const erase = button("Delete permanently Family time");
  page.once("dialog", (d) => d.dismiss());
  await erase.click();
  assert.equal((await saved(app, id))?.removed, today);
  page.once("dialog", (d) => d.accept());
  await erase.click();
  await list.getByText("No removed entries.").waitFor();
  assert.equal(await saved(app, id), undefined);
  assert.equal(await button("Undo").count(), 0);
});

test("a capture and a goal are removed from their form, and their draft is not saved", async (t) => {
  const app = await openApp(t, {
    items: [
      task("idea", "Film idea", "", { area: "Inbox" }),
      task("goal", "Read more", "", { kind: "goal" }),
    ],
  });
  const { page, agenda, button, navigate } = app;
  await button("Inbox 1").click();
  await agenda.getByRole("button", { name: /^Film idea/ }).click();
  await unfold(page, "More options");
  await page.getByLabel("Notes").fill("Half a thought");
  await button("Remove").click();
  await button("Inbox").waitFor();
  assert.deepEqual(await saved(app, "idea"), {
    ...task("idea", "Film idea", "", { area: "Inbox" }),
    removed: today,
  });
  await navigate("Life");
  await agenda.getByRole("button", { name: /^Read more/ }).click();
  await button("Remove").click();
  await page.getByText("Read more removed.").waitFor();
  assert.equal(await agenda.getByRole("article").count(), 0);
  // A new entry has nothing to remove yet.
  await button("+ New entry").click();
  assert.equal(await button("Remove").count(), 0);
});

test("a routine stops from a day on, and undo brings back all of it", async (t) => {
  const app = await openApp(t, {
    items: [-1, 0, 1, 2].flatMap((n) => routine(on(n), "Normal")),
  });
  const { page, agenda, button, drawer, navigate, itemsOf } = app;
  await agenda.getByRole("button", { name: /^Cycling/ }).click();
  await unfold(page, "More actions");
  await drawer.getByRole("button", { name: /later ones/ }).click();
  await page.getByText("3 entries removed.").waitFor();
  const gone = async () =>
    (await itemsOf()).filter((i) => i.removed).map((i) => i.id);
  assert.deepEqual(
    (await gone()).toSorted(),
    [0, 1, 2].map((n) => on(n) + "-0"),
  );
  await navigate("Planner");
  await dayOf(page).fill(on(5));
  await button("Templates").click();
  await page.getByText(/6 new entries/).waitFor();
  await navigate("Today");
  await agenda.getByRole("button", { name: /^Gym/ }).click();
  await unfold(page, "More actions");
  await drawer.getByRole("button", { name: /later ones/ }).click();
  await page.getByText("3 entries removed.").waitFor();
  await button("Undo").click();
  await agenda.getByText("0 of 6 complete").waitFor();
  assert.equal((await gone()).length, 3);
  await navigate("Planner");
  await dayOf(page).fill(on(5));
  await button("Templates").click();
  await page.getByText(/6 new entries/).waitFor();
});

test("removing something that changed elsewhere asks first", async (t) => {
  const app = await openApp(t, { items: [task("a", "Pay rent", today)] });
  const { page, agenda, drawer, elsewhere } = app;
  await agenda.getByRole("button", { name: /^Pay rent/ }).click();
  await elsewhere((items) => ({ ...items[0], note: "Paid half" }));
  await unfold(page, "More actions");
  await drawer.getByRole("button", { name: "Remove", exact: true }).click();
  await drawer.getByText(/^Conflict/).waitFor();
  assert.equal((await saved(app, "a"))?.removed, undefined);
  await drawer.getByText("Paid half").waitFor();
  await unfold(page, "More actions");
  await drawer.getByRole("button", { name: "Remove", exact: true }).click();
  await page.getByText("Pay rent removed.").waitFor();
  const now = await saved(app, "a");
  assert.deepEqual([now?.removed, now?.note], [today, "Paid half"]);
});

test("a task without a day is found in Planner and gets one", async (t) => {
  const app = await openApp(t, {
    items: [
      task("hidden", "Renew passport", "", { area: "Planner" }),
      task("inbox", "An idea", "", { area: "Inbox" }),
    ],
  });
  const { page, agenda, button, drawer, navigate } = app;
  await navigate("Planner");
  const undated = group(page, "Unscheduled");
  await undated.getByText("Unscheduled · 1").click();
  assert.equal(await undated.getByText("An idea").count(), 0);
  await undated.getByRole("button", { name: /^Renew passport/ }).click();
  await drawer.getByRole("button", { name: "Edit block" }).click();
  await page.getByLabel("Date", { exact: true }).fill(on(3));
  await button("Save").click();
  await agenda.getByText("Renew passport").waitFor();
  assert.equal(await undated.count(), 0);
  assert.equal((await saved(app, "hidden"))?.date, on(3));
  assert.equal((await app.itemsOf()).length, 2);
});

test("unfinished tasks wait in a line until something is done about them", async (t) => {
  const app = await openApp(t, {
    width: 375,
    items: [
      task("bill", "Pay electricity", on(-1)),
      task("old", "Old errand", on(-200)),
      task("move", "Call plumber", on(-3)),
      task("skip", "Water plants", on(-2)),
      task("next", "Tomorrow's task", on(1)),
      block("missed", "Missed gym", on(-1), "09:00"),
      task("now", "For today", today),
    ],
  });
  const { page, agenda, drawer, snapshot, navigate } = app;
  await agenda.getByText("0 of 1 complete").waitFor();
  const late = group(page, "Unfinished from earlier");
  await late.getByText("Unfinished from earlier · 4").click();
  await late.getByText("Old errand").waitFor();
  assert.equal(await late.getByRole("article").count(), 4);
  await snapshot("unfinished");
  await late.getByLabel("Toggle Pay electricity").click();
  await late.getByText("Unfinished from earlier · 3").waitFor();
  await late.getByRole("button", { name: /^Water plants/ }).click();
  await unfold(page, "More actions");
  await drawer.getByRole("button", { name: "Skip" }).click();
  await late.getByText("Unfinished from earlier · 2").waitFor();
  await page.keyboard.press("Escape");
  await late.getByRole("button", { name: /^Call plumber/ }).click();
  await drawer.getByRole("button", { name: /^Add to today/ }).click();
  await page.keyboard.press("Escape");
  await agenda.getByText("0 of 2 complete").waitFor();
  await late.getByRole("button", { name: /^Old errand/ }).click();
  await unfold(page, "More actions");
  await drawer.getByRole("button", { name: "Remove", exact: true }).click();
  await late.waitFor({ state: "detached" });
  const state = async (id: string) => {
    const i = await saved(app, id);
    return [i?.date, i?.status, i?.removed];
  };
  // Nothing moved by itself, and what was done keeps the day it was for.
  assert.deepEqual(await state("bill"), [on(-1), "Done", undefined]);
  assert.deepEqual(await state("skip"), [on(-2), "Skipped", undefined]);
  assert.deepEqual(await state("move"), [today, "Pending", undefined]);
  assert.deepEqual(await state("missed"), [on(-1), "Pending", undefined]);
  await navigate("Planner");
  assert.equal(await late.count(), 0);
});

test("Planner shows seven days at a time, however many there are", async (t) => {
  const items = Array.from({ length: 40 }, (_, n) =>
    routine(on(n - 30), "Normal"),
  ).flat();
  const app = await openApp(t, {
    width: 375,
    items: [...items, task("far", "Renew insurance", on(60))],
  });
  const { page, agenda, button, navigate, snapshot } = app;
  await navigate("Planner");
  await agenda.getByText("0 of 49 complete").waitFor();
  assert.equal(await agenda.getByRole("article").count(), 49);
  await snapshot("planner-week");
  await button("Earlier entries").click();
  assert.equal(await dayOf(page).inputValue(), on(-7));
  await agenda.getByText("0 of 49 complete").waitFor();
  await button("Back to today").click();
  assert.equal(await dayOf(page).inputValue(), today);
  await button("Later entries").click();
  await agenda.getByText("0 of 21 complete").waitFor();
  // Over the weeks that hold nothing.
  await button("Later entries").click();
  await agenda.getByText("Renew insurance").waitFor();
  assert.equal(await button("Later entries").count(), 0);
});

test("undo of a stopped routine keeps a later change of its template", async (t) => {
  const app = await openApp(t, { items: routine(today, "Normal") });
  const { page, agenda, button, drawer, navigate, read } = app;
  await navigate("Planner");
  await agenda.getByRole("button", { name: /^Cycling/ }).click();
  await unfold(page, "More actions");
  await drawer.getByRole("button", { name: /later ones/ }).click();
  await page.getByText("Cycling removed.").waitFor();
  // Another device changes the time of the gym, and this page has read it.
  const { rev, data } = await read();
  const Work = data!.templates!.Work!.map((s) =>
    s.key === "1" ? { ...s, time: "08:15" } : s,
  );
  await app.send("save", {
    rev,
    data: { items: [], modes: {}, templates: { Work } },
  });
  await button("Undo").click();
  await page.getByText(/^Conflict/).waitFor();
  await button("Undo").click();
  await agenda.getByRole("button", { name: /^Cycling/ }).waitFor();
  const slots = (await read()).data!.templates!.Work!;
  assert.equal(slots.find((s) => s.key === "1")?.time, "08:15");
  assert.equal(slots.find((s) => s.key === "0")?.enabled, true);
});

test("the keyboard keeps its place after a removal, undo and restore", async (t) => {
  const { page, agenda, button, drawer, navigate } = await openApp(t, {
    items: [task("a", "Pay rent", today)],
  });
  const focused = () => page.evaluate(() => document.activeElement?.tagName);
  const remove = async () => {
    await agenda.getByRole("button", { name: /^Pay rent/ }).click();
    await unfold(page, "More actions");
    await drawer.getByRole("button", { name: "Remove", exact: true }).click();
    await page.getByText("Pay rent removed.").waitFor();
    await drawer.waitFor({ state: "detached" });
  };
  await remove();
  assert.equal(await focused(), "MAIN");
  await button("Undo").click();
  await agenda.getByText("Pay rent").waitFor();
  assert.equal(await focused(), "MAIN");
  await remove();
  await navigate("Planner");
  await button("Removed entries").click();
  await button("Restore Pay rent").click();
  await page.getByText("No removed entries.").waitFor();
  assert.equal(await focused(), "MAIN");
});

test("a block that lost its day stays under Unscheduled", async (t) => {
  const { page, agenda, button, drawer, navigate } = await openApp(t, {
    items: routine(today, "Normal"),
  });
  await navigate("Planner");
  await agenda.getByRole("button", { name: /^Family time/ }).click();
  await drawer.getByRole("button", { name: "Edit block" }).click();
  await page.getByLabel("Date", { exact: true }).fill("");
  await button("Save").click();
  await page.getByText("Unscheduled · 1").waitFor();
  await page.reload();
  await navigate("Planner");
  await agenda.getByText("0 of 6 complete").waitFor();
  await page.getByText("Unscheduled · 1").waitFor();
});

const midnight = async (page: App["page"], days: number, time = "00:00:05") => {
  await page.clock.setFixedTime(new Date(on(days) + `T${time}+05:30`));
  await page.evaluate(() =>
    document.dispatchEvent(new Event("visibilitychange")),
  );
};
test("Today follows the calendar at midnight in India", async (t) => {
  const { page, agenda } = await openApp(t, {
    items: [task("a", "First day", today), task("b", "Second day", on(1))],
  });
  await agenda.getByText("First day").waitFor();
  await midnight(page, 0, "23:59:55");
  assert.equal(await dayOf(page).inputValue(), today);
  await midnight(page, 1);
  await agenda.getByText("Second day").waitFor();
  assert.equal(await dayOf(page).inputValue(), on(1));
  await page.getByText("Unfinished from earlier · 1").waitFor();
});

test("a picked day and an open form stay over midnight", async (t) => {
  const { page, agenda, button, navigate, itemsOf } = await openApp(t, {
    items: [task("a", "First day", today), task("c", "Picked", on(3))],
  });
  await dayOf(page).fill(on(3));
  await agenda.getByText("Picked").waitFor();
  await midnight(page, 1);
  assert.equal(await dayOf(page).inputValue(), on(3));
  await button("Back to today").click();
  assert.equal(await dayOf(page).inputValue(), on(1));

  await button("+ New entry").click();
  await page.getByLabel("Title", { exact: true }).fill("Late thought");
  await midnight(page, 2);
  assert.equal(
    await page.getByLabel("Title", { exact: true }).inputValue(),
    "Late thought",
  );
  await button("Save").click();
  // Closing the form is what lets the new day in.
  await page.waitForFunction(
    (day) =>
      document.querySelector<HTMLInputElement>('input[aria-label="Day"]')
        ?.value === day,
    on(2),
  );
  const made = (await itemsOf()).find((i) => i.title === "Late thought");
  assert.equal(made?.date, on(1));

  // Leaving a picked day and coming back to Today shows today.
  await dayOf(page).fill(on(-5));
  await navigate("Learn");
  await navigate("Today");
  assert.equal(await dayOf(page).inputValue(), on(2));
});

// Holds the answers to saves back until the returned function is called.
async function slowSaves(page: App["page"]) {
  let answer = () => {};
  const held = new Promise<void>((done) => (answer = done));
  await page.route("**/save", async (route) => {
    const response = await route.fetch();
    await held;
    await route.fulfill({ response });
  });
  return () => answer();
}

test("a form opened while something else is saved keeps what is typed", async (t) => {
  for (const action of ["remove", "undo", "tick"]) {
    const { page, agenda, button, drawer } = await openApp(t, {
      items: [task("a", "Pay rent", today), task("b", "Call home", today)],
    });
    if (action === "undo") {
      await agenda.getByRole("button", { name: /^Pay rent/ }).click();
      await unfold(page, "More actions");
      await drawer.getByRole("button", { name: "Remove", exact: true }).click();
      await page.getByText("Pay rent removed.").waitFor();
    }
    const answer = await slowSaves(page);
    if (action === "undo") await button("Undo").click();
    else if (action === "remove") {
      await agenda.getByRole("button", { name: /^Pay rent/ }).click();
      await unfold(page, "More actions");
      await drawer.getByRole("button", { name: "Remove", exact: true }).click();
      await page.keyboard.press("Escape");
    } else await agenda.getByLabel("Toggle Pay rent").click();
    await button("+ New entry").click();
    const title = page.getByLabel("Title", { exact: true });
    await title.fill("Half a tho");
    answer();
    await page.waitForFunction(
      () =>
        !document.querySelector<HTMLButtonElement>(".editor .primary")
          ?.disabled,
    );
    await page.keyboard.type("ught");
    assert.equal(await title.inputValue(), "Half a thought", action);
  }
});

test("a drawer keeps what is typed when its block was removed elsewhere", async (t) => {
  const { page, agenda, drawer, elsewhere } = await openApp(t, {
    items: [block("a", "Gym", today, "09:00")],
  });
  await agenda.getByRole("button", { name: /^Gym/ }).click();
  await unfold(page, "More actions");
  await drawer.getByRole("button", { name: "Log symptom" }).click();
  const note = drawer.getByLabel("Note", { exact: true });
  await drawer.getByLabel("Body part").fill("Knee");
  await note.fill("After the last set");
  await elsewhere((items) => ({ ...items[0], removed: today }));
  await drawer.getByRole("button", { name: "Save" }).click();
  await drawer.getByText(/^Conflict/).waitFor();
  assert.equal(await note.inputValue(), "After the last set");
  await drawer.getByRole("button", { name: "Save" }).click();
  await drawer.getByText("This block was removed.").waitFor();
  await page.keyboard.press("Escape");
  // An empty day counts nothing.
  await agenda.getByText("0 of 1 complete").waitFor({ state: "hidden" });
});

test("Unscheduled retains finished Planner entries after reload", async (t) => {
  const { page, navigate } = await openApp(t, {
    items: [
      task("p", "Pending task", "", { area: "Planner" }),
      task("d", "Done task", "", { area: "Planner", status: "Done" }),
      task("s", "Skipped task", "", { area: "Planner", status: "Skipped" }),
    ],
  });
  await page.reload();
  await navigate("Planner");
  const list = group(page, "Unscheduled");
  await list.locator("summary").click();
  await list.getByText("Pending task", { exact: true }).waitFor();
  for (const status of ["Done", "Skipped"])
    assert.equal(
      await list.getByText(status + " task", { exact: true }).count(),
      1,
    );
});
