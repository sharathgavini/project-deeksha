import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import type { SharedChange } from "../../src/contracts/household.ts";
import type { Rec } from "../../src/contracts/records.ts";
import { monday, shift, shortDate } from "../../web/shared/dates.ts";
import { block } from "../fixtures/plan.ts";
import { lifted, logsOf, planOf, session } from "../fixtures/replaced.ts";
import { on, openApp, today, type App, unfold } from "../helpers/app.ts";
import {
  hold,
  homeOf,
  openTwo,
  sharePorridge,
  type Person,
  showDays,
} from "../helpers/household.ts";

// Everything here was logged one to two years ago, except what is named new.
const old = on(-400);
const older = on(-700);
const row = <K extends "ride" | "sleep" | "checkin">(
  kind: K,
  id: string,
  body: Rec<K>["body"],
) => ({ kind, id, parent: null, archived: false, body }) as Rec<K>;
const ride = (id: string, day: string, km: number) =>
  row("ride", id, {
    day,
    time: "",
    km,
    minutes: null,
    power: null,
    entry: "",
    note: "",
  });
const night = (day: string, minutes: number) =>
  row("sleep", "sleep-" + day, {
    day,
    minutes,
    bed: "",
    wake: "",
    quality: null,
    note: "",
  });
const weight = (day: string, kg: number) =>
  row("checkin", "checkin-" + day, {
    day,
    kg,
    life: null,
    foodComplete: false,
    dayType: "",
  });

// What the page asks of the server from now on, and what comes back.
function traffic({ page }: Pick<App, "page">) {
  const calls: { path: string; body: string; answer: Promise<string> }[] = [];
  page.on("request", (request) => {
    if (request.method() !== "POST") return;
    calls.push({
      path: new URL(request.url()).pathname,
      body: request.postData() ?? "",
      answer: request
        .response()
        .then((r) => r?.text() ?? "")
        .catch(() => ""),
    });
  });
  return calls;
}
const dayOf = (page: App["page"]) => page.getByLabel("Day", { exact: true });

test("an account of two years starts with its last weeks only", async (t) => {
  const app = await openApp(t, {
    items: [
      block("new", "New gym", today, "18:00"),
      block("old", "Old gym", old, "18:00", { status: "Done" }),
      block("older", "Older gym", older, "18:00", { status: "Done" }),
    ],
    records: [ride("ride-old", old, 41), ride("ride-new", today, 21)],
  });
  const { page, agenda, button, navigate, snapshot } = app;
  // Finish the first page's follow-up lookup before measuring the reload.
  await page.waitForLoadState("networkidle");
  const calls = traffic(app);
  await page.reload();
  await agenda.getByText("New gym").waitFor();
  await page.waitForLoadState("networkidle");
  // Today also asks for the career (follow-ups due), the Garmin recovery nudge
  // and the Garmin rides of eight weeks for the cards.
  assert.deepEqual(calls.map((c) => c.path).sort(), [
    "/garmin",
    "/garminCycling",
    "/history",
    "/read",
  ]);
  const historyCall = calls.find((c) => c.path === "/history")!;
  assert.deepEqual(JSON.parse(historyCall.body), { view: "career" });
  const start = JSON.parse(await calls[0].answer);
  assert.deepEqual(
    start.data.items.map((i: { id: string }) => i.id),
    ["new"],
  );
  assert.deepEqual(
    start.records.map((r: Rec) => r.id),
    ["ride-new"],
  );

  // An old day of Today.
  await dayOf(page).fill(old);
  await agenda.getByText("Old gym").waitFor();
  assert.equal(await agenda.getByText("New gym").count(), 0);

  // Planner shows seven days, and turns by a week from any day.
  await dayOf(page).fill(today);
  await navigate("Planner");
  await agenda.getByText("New gym").waitFor();
  assert.equal(await agenda.getByText("Old gym").count(), 0);
  assert(!(await button("Later entries").count()));
  const title = agenda.getByText("Old gym");
  await dayOf(page).fill(shift(old, 7));
  await agenda.getByText("No entries here.").waitFor();
  await button("Earlier entries").click();
  await title.waitFor();
  assert.equal(await dayOf(page).inputValue(), old);
  assert.equal(await agenda.getByText("New gym").count(), 0);
  await page.setViewportSize({ width: 375, height: 900 });
  await snapshot("planner-earlier-375");
  await page.setViewportSize({ width: 1320, height: 900 });
  await button("Later entries").click();
  await title.waitFor({ state: "detached" });

  // Health lists older rides behind the same buttons.
  await navigate("Health");
  await button("Rides").click();
  await page.getByText("21 km").waitFor();
  assert.equal(await page.getByText("41 km").count(), 0);
  await button("Earlier rides").click();
  await page.getByText("41 km").waitFor();
  assert.equal(await page.getByText("21 km").count(), 0);
  await button("Later rides").click();
  await page.getByText("21 km").waitFor();

  // The export holds all of it.
  const downloading = page.waitForEvent("download");
  await button("More").click();
  await button("Export JSON").click();
  const file = await (await downloading).path();
  const all = await readFile(file, "utf8");
  for (const id of ["new", "old", "older", "ride-old"])
    assert(all.includes(`"${id}"`), id);
});

test("search finds an old entry, which can be edited", async (t) => {
  const app = await openApp(t, {
    items: [
      block("new", "Dentist call", today, "18:00"),
      block("old", "Dentist visit", old, "18:00"),
      block("done", "Dentist bill", older, "18:00", { status: "Done" }),
    ],
  });
  const { page, agenda, button, navigate, itemsOf } = app;
  await navigate("Planner");
  await button("Search").click();
  await page.getByRole("searchbox").fill("dentist");
  await agenda.getByText("Dentist bill").waitFor();
  assert.equal(await agenda.getByRole("article").count(), 3);
  await agenda.getByRole("button", { name: /^Dentist bill/ }).click();
  await unfold(page, "More options");
  await page.getByLabel("Notes").fill("Paid in cash");
  await button("Save").click();
  await page.getByRole("status").getByText("Saved").waitFor();
  const saved = (await itemsOf()).find((i) => i.id === "done");
  assert.equal(saved?.note, "Paid in cash");
  assert.equal(saved.date, older);
  assert.equal((await itemsOf()).length, 3);
});

test("old rows that fail to load can be tried again", async (t) => {
  const { page, agenda, button } = await openApp(t, {
    items: [block("old", "Old gym", old, "18:00")],
  });
  // A failed answer never looks like an empty day, and nothing repeats itself.
  let asked = 0;
  await page.route("**/history", (route) => {
    asked++;
    return route.abort();
  });
  await dayOf(page).fill(old);
  const alert = page.getByRole("alert");
  await alert.getByText("Could not load this.").waitFor();
  assert.equal(await agenda.count(), 0);
  const failed = asked;
  await page.waitForTimeout(600);
  assert.equal(asked, failed);
  await page.unroute("**/history");
  await button("Retry").click();
  await agenda.getByText("Old gym").waitFor();
  assert.equal(await alert.count(), 0);
});

test("a search that failed never says that nothing matches", async (t) => {
  const { page, button, navigate } = await openApp(t, {
    items: [block("old", "Dentist visit", old, "18:00")],
  });
  await navigate("Planner");
  await button("Search").click();
  await page.route("**/history", (route) => route.abort());
  await page.getByRole("searchbox").fill("dentist");
  const failed = page
    .getByRole("alert")
    .getByText("Could not load this.")
    .first();
  await failed.waitFor();
  const none = page.getByText("No matching entries.");
  assert.equal(await none.count(), 0);
  await page.unroute("**/history");
  await button("Retry").first().click();
  await page.getByText("Dentist visit").waitFor();
  await page.getByRole("searchbox").fill("plumber");
  await none.waitFor();
});

test("an export that cannot start says so on the page", async (t) => {
  const { page, button, server } = await openApp(t, { width: 390 });
  const context = page.context();
  const files: string[] = [];
  page.on("download", (file) => files.push(file.url()));
  const failed = page.getByRole("alert").getByText("Export failed.");
  const exportAll = async () => {
    await button("More").click();
    await button("Export JSON").click();
  };
  await context.setOffline(true);
  await exportAll();
  // An open menu would cover the message.
  await failed.waitFor();
  assert.equal(await page.getByRole("dialog").count(), 0);
  await context.setOffline(false);
  const downloading = page.waitForEvent("download");
  await exportAll();
  assert.match((await downloading).suggestedFilename(), /^deeksha-.*\.json$/);
  assert.equal(await failed.count(), 0);
  await context.clearCookies();
  await exportAll();
  await failed.waitFor();
  assert.equal(files.length, 1);
  assert.equal(page.url(), server.origin + "/");
});

test("a slow old answer does not undo a save", async (t) => {
  const app = await openApp(t, {
    items: [
      block("new", "New gym", today, "18:00"),
      block("old", "Old gym", old, "18:00"),
    ],
  });
  const { page, agenda, button, itemsOf } = app;
  await dayOf(page).fill(old);
  const toggle = agenda.getByRole("button", { name: "Toggle Old gym" });
  await toggle.waitFor();
  // A search reads the entry before it is saved and answers after that.
  let release = () => {};
  const free = new Promise<void>((done) => (release = done));
  let read = () => {};
  const early = new Promise<void>((done) => (read = done));
  await page.route("**/history", async (route) => {
    const response = await route.fetch();
    read();
    await free;
    await route.fulfill({ response });
  });
  await button("Search").click();
  const search = page.getByRole("searchbox");
  await search.fill("gym");
  await early;
  await search.fill("");
  await toggle.click();
  await page.getByRole("status").getByText("Saved").waitFor();
  const answered = page.waitForResponse((r) => r.url().endsWith("/history"));
  release();
  await answered;
  await page.unroute("**/history");
  const isDone = () => toggle.getAttribute("aria-pressed");
  assert.equal(await isDone(), "true");
  await search.fill("gym");
  await agenda.getByText("New gym").waitFor();
  assert.equal(await isDone(), "true");
  const saved = (await itemsOf()).find((i) => i.id === "old");
  assert.equal(saved?.status, "Done");
});

test("a read that lands under an open form does not hide a conflict", async (t) => {
  const { page, agenda, button, itemsOf, elsewhere } = await openApp(t, {
    items: [
      block("new", "New gym", today, "18:00"),
      block("old", "Old gym", old, "18:00"),
    ],
  });
  await elsewhere((items) => ({
    ...items.find((i) => i.id === "new"),
    note: "Their note",
  }));
  let release = () => {};
  const free = new Promise<void>((done) => (release = done));
  await page.route("**/read", async (route) => {
    await free;
    await route.continue();
  });
  // The old day shows that something was saved elsewhere.
  const asked = page.waitForRequest("**/read");
  await dayOf(page).fill(old);
  await agenda.getByText("Old gym").waitFor();
  await asked;
  await dayOf(page).fill(today);
  await agenda.getByRole("button", { name: /^New gym/ }).click();
  await button("Edit block").click();
  await unfold(page, "More options");
  await page.getByLabel("Notes").fill("My note");
  const read = page.waitForResponse("**/read");
  release();
  await (await read).finished();
  await button("Save").click();
  await page
    .getByRole("alert")
    .getByText(/^Conflict\. This was also changed elsewhere/)
    .waitFor();
  const note = (await itemsOf()).find((i) => i.id === "new")?.note;
  assert.equal(note, "Their note");
});

test("a conflict on an old entry keeps the draft and reads little", async (t) => {
  const more = Array.from({ length: 300 }, (_, i) =>
    block("bulk-" + i, "Bulk " + i, on(-300 - (i % 90)), "07:00", {
      status: "Done",
      note: "x".repeat(500),
    }),
  );
  const app = await openApp(t, {
    items: [block("old", "Dentist visit", old, "18:00"), ...more],
  });
  const { page, agenda, button, navigate, itemsOf, elsewhere } = app;
  await navigate("Planner");
  await button("Search").click();
  await page.getByRole("searchbox").fill("dentist");
  await agenda.getByRole("button", { name: /^Dentist visit/ }).click();
  await unfold(page, "More options");
  await page.getByLabel("Notes").fill("My note");
  await elsewhere((items) => ({
    ...items.find((i) => i.id === "old"),
    note: "Their note",
  }));
  const calls = traffic(app);
  await button("Save").click();
  await page
    .getByRole("alert")
    .getByText(/^Conflict\. This was also changed elsewhere/)
    .waitFor();
  assert.equal(await page.getByLabel("Notes").inputValue(), "My note");
  const reads = calls.filter((c) => c.path === "/read");
  assert.equal(reads.length, 1);
  const text = await reads[0].answer;
  assert(text.includes("Their note") && !text.includes("bulk-"));
  assert(text.length < 10_000, String(text.length));
  await button("Save").click();
  await page.getByRole("status").getByText("Saved").waitFor();
  assert.equal((await itemsOf()).find((i) => i.id === "old")?.note, "My note");
});

test("a night that was logged long ago is not overwritten", async (t) => {
  const { page, button, drawer, navigate, recordsOf } = await openApp(t, {
    records: [night(old, 400)],
  });
  await navigate("Health");
  await button("Sleep").click();
  await page.getByRole("button", { name: "Log sleep" }).click();
  const save = drawer.getByRole("button", { name: "Save", exact: true });
  await drawer.getByLabel("Morning you woke up").fill(old);
  await drawer.getByLabel("Hours asleep").fill("9");
  // Whether the night came in time or not, saving must not replace it.
  await save.click();
  await drawer.getByRole("alert").waitFor();
  await save.click();
  await drawer.getByText(/already logged/).waitFor();
  const nights = await recordsOf("sleep");
  assert.deepEqual(
    nights.map((n) => n.body.minutes),
    [400],
  );
});

test("an exercise finds its last time from long ago", async (t) => {
  const [before, now] = [session("before", old), session("now", today)];
  const done = planOf("plan-before", before, "Gym", ["Press", "Row"]);
  const next = planOf("plan-now", now, "Gym", ["Press", "Curl"]);
  const { page, agenda, button, drawer, navigate } = await openApp(t, {
    items: [before, now],
    records: [
      ...["Press", "Row", "Curl"].map((title): Rec => ({
        kind: "library",
        id: title,
        parent: null,
        archived: false,
        body: {
          title,
          instructions: "",
          link: "",
          amount: "3 × 8",
          minutes: null,
          category: "Gym",
          demo: "",
        },
      })),
      {
        kind: "routine",
        id: "routine",
        parent: null,
        archived: false,
        body: {
          title: "Gym",
          area: "Health",
          objective: "",
          steps: [{ item: "Press", amount: "", minutes: null }],
        },
      },
      done,
      next,
      ...logsOf(done, old, [{ sets: lifted(62.5) }, { sets: lifted(50) }]),
    ],
  });
  await agenda.getByRole("button", { name: /^Session now/ }).click();
  await button("Log step: Press").click();
  await drawer
    .getByText(new RegExp(`^Last time, ${shortDate(old)}:.*62.5 kg`))
    .waitFor();
  await button("Fill from last time").click();
  assert.equal(await drawer.getByLabel("Set 1 Load (kg)").inputValue(), "62.5");
  await button("Cancel").click();
  await button("Discard").click();
  await button("Log step: Curl").click();
  await drawer.getByText("No earlier session of this exercise.").waitFor();
  await page.keyboard.press("Escape");
  // Health lists an exercise whatever its age.
  await navigate("Health");
  await button("Gym").click();
  await page
    .getByText(/62.5 kg/)
    .first()
    .waitFor();
});

test("Progress of an old week counts what was logged then", async (t) => {
  const { page, button, navigate } = await openApp(t, {
    records: [
      weight(on(-84), 81.5),
      weight(on(-91), 82.5),
      ride("one", on(-84), 20),
      ride("two", on(-91), 32),
      weight(today, 78),
    ],
  });
  await navigate("Progress");
  const value = (name: string) =>
    page.locator("button.pg-row", { hasText: name });
  await value("Body weight").locator("b", { hasText: "78 kg" }).waitFor();
  for (let i = 0; i < 12; i++) await button("Previous progress week").click();
  await value("Body weight").locator("b", { hasText: "81.5 kg" }).waitFor();
  assert.match(await value("Body weight").innerText(), /81\.5 kg\s+−1 kg/);
  assert.match(await value("Cycling").innerText(), /20 km\s+−12 km/);
});

test("a week from long ago can be copied", async (t) => {
  const from = monday(old);
  const { page, button, navigate, itemsOf } = await openApp(t, {
    items: [
      block("old", "Long run", from, "06:00", { status: "Done" }),
      block("older", "Swim", monday(older), "06:00"),
    ],
  });
  await navigate("Planner");
  await button("Plan week").click();
  const week = page.getByRole("region", { name: "Week plan" });
  await unfold(page, "Fill this week");
  const source = week.getByLabel("Copy from");
  await source.waitFor();
  assert.deepEqual(
    await source
      .locator("option")
      .evaluateAll((all) => all.map((o) => (o as HTMLOptionElement).value)),
    [from, monday(older)],
  );
  await source.selectOption(from);
  await unfold(page, "Fill this week");
  await button("Copy week").click();
  await week.getByText("Long run").waitFor();
  await button("Confirm week").click();
  await page.getByRole("status").getByText("Saved").waitFor();
  const copies = (await itemsOf()).filter((i) => i.date === monday(on(7)));
  assert.deepEqual(
    copies.map((i) => [i.title, i.time, i.status]),
    [["Long run", "06:00", "Pending"]],
  );
});

// Plans one more shared meal, ten weeks ago.
async function shareCurry(who: Person, dinner: SharedChange) {
  assert(dinner.kind === "dish");
  const body = { ...dinner.body, day: on(-70), title: "Curry" };
  const { id: home, rev } = await homeOf(who);
  const changes = [{ ...dinner, id: "curry", body }];
  await who.send("share", { home, rev, changes });
  return body;
}

test("a list of earlier dishes says while it is not complete", async (t) => {
  const [mine, theirs] = await openTwo(t);
  const { dinner } = await sharePorridge(mine, theirs);
  await shareCurry(mine, dinner);
  await mine.page.reload();
  await mine.openFood("Week");
  const slow = await hold(mine, "home", (b) => "dishes" in b);
  await mine.button(/^Add a meal on Friday/).click();
  await slow.held;
  await mine.dish().waitFor();
  await mine.drawer.getByText("Loading…").waitFor();
  await slow.release();
  await mine.drawer.getByRole("button", { name: /^Curry/ }).waitFor();
  assert.equal(await mine.drawer.getByText("Loading…").count(), 0);
});

test("a shared meal of long ago tells that it was eaten", async (t) => {
  const [mine, theirs] = await openTwo(t);
  const { dinner } = await sharePorridge(mine, theirs);
  const curry = await shareCurry(mine, dinner);
  await mine.send("track", {
    rev: (await mine.read()).rev,
    changes: [
      {
        kind: "food",
        id: "eaten",
        parent: null,
        archived: false,
        body: {
          day: curry.day,
          time: "",
          slot: "Dinner",
          title: "Curry",
          portions: 1,
          items: curry.items,
          note: "",
          origin: "plan",
          dish: "curry",
        },
      },
    ],
  });
  const { page, tap, drawer, openFood } = mine;
  await page.reload();
  await openFood("Week");
  for (let i = 0; i < 10; i++) await tap("Week before");
  // Until its logs are here, nothing offers to log it again.
  await page.route("**/history", (route) => route.abort());
  await showDays(mine);
  await tap(/^Curry/);
  await drawer.getByText("Could not load this.").waitFor();
  assert.equal(await drawer.getByText("Log food").count(), 0);
  await page.unroute("**/history");
  await drawer.getByRole("button", { name: "Retry" }).click();
  await drawer.getByText("Logged 1 time").waitFor();
  await drawer.getByRole("button", { name: "Log more" }).waitFor();
});

test("two people open a shared week from before", async (t) => {
  const [mine, theirs] = await openTwo(t);
  const { dinner } = await sharePorridge(mine, theirs);
  assert(dinner.kind === "dish");
  const home = await homeOf(mine);
  const day = on(-70);
  const body = { ...dinner.body, day, title: "Old curry" };
  await mine.send("share", {
    home: home.id,
    rev: home.rev,
    changes: [{ ...dinner, id: "curry", body }],
  });
  for (const who of [mine, theirs]) {
    await who.page.reload();
    await who.openFood("Week");
    assert.equal(await who.page.getByText("Old curry").count(), 0);
    for (let i = 0; i < 10; i++) await who.tap("Week before");
    await showDays(who);
    await who.page.getByText("Old curry").waitFor();
  }
  // The other one's change of that week arrives while it is on screen.
  // The app locks such a week, so the row itself is changed.
  await mine.server.db.query(
    `UPDATE shared_records SET body=body||'{"title":"Old soup"}' WHERE household=${home.id} AND id='curry'`,
  );
  await mine.server.db.query(
    `UPDATE households SET rev=rev+1 WHERE id=${home.id}`,
  );
  await mine.page.getByText("Old soup").waitFor();
  // Coming back to this week, an old answer on its way changes nothing.
  const slow = await hold(theirs, "home", (b) => "weeks" in b);
  await theirs.tap("Week before");
  await slow.held;
  await theirs.tap("This week");
  await theirs.page.getByText("Test porridge").first().waitFor();
  await slow.release();
  await theirs.page.getByText("Test porridge").first().waitFor();
});
