// The second week of two people who have months of history: two devices at odds,
// no connection, a session that ended, an old log put right, and New Year.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Bodies, Kind, Rec } from "../../src/contracts/records.ts";
import { weekday, weekOf, monday } from "../../web/shared/dates.ts";
import { block } from "../fixtures/plan.ts";
import { on, openApp, today, type App, unfold } from "../helpers/app.ts";
import { homeOf, openTwo, sharePorridge } from "../helpers/household.ts";
import { password } from "../helpers/server.ts";

const row = <K extends Kind>(kind: K, id: string, body: Bodies[K]) =>
  ({ kind, id, parent: null, archived: false, body }) as Rec<K>;
const ride = (day: string, km: number, note = "") =>
  row("ride", "ride-" + day, {
    ...{ day, km, note, time: "", entry: "" },
    ...{ minutes: null, power: null },
  });
const months = 18;
// A ride and a block on this weekday of each of the last weeks, each of another
// length, so that every figure tells which week it is of.
const history = {
  items: Array.from({ length: months }, (_, n) =>
    block("gym-" + n, "Gym " + n, on(-7 * n), "18:00", {
      status: n ? "Done" : "Pending",
    }),
  ),
  records: Array.from({ length: months }, (_, n) => ride(on(-7 * n), 100 + n)),
};
const dayOf = (page: App["page"]) => page.getByLabel("Day", { exact: true });
const figure = (page: App["page"], name: string) =>
  page.locator("button.pg-row", { hasText: name }).locator("b");

// The same person in another browser, with a session of its own.
async function anotherDevice({ page, server, name }: App) {
  const answer = await server.call("login", { name, password });
  assert.equal(answer.status, 200);
  const [key, value] = answer.headers
    .get("set-cookie")!
    .split(";")[0]
    .split("=");
  const context = await page
    .context()
    .browser()!
    .newContext({ viewport: { width: 1320, height: 900 } });
  await context.addCookies([{ name: key, value, url: server.origin }]);
  const laptop = await context.newPage();
  laptop.setDefaultTimeout(8000);
  await laptop.clock.setFixedTime(new Date(today + "T10:00:00+05:30"));
  await laptop.goto(server.origin);
  const agenda = laptop.getByRole("region", { name: "Agenda" });
  await agenda.waitFor();
  return { page: laptop, agenda, close: () => context.close() };
}

test("a phone behind the laptop is told of it, and keeps what was typed", async (t) => {
  const app = await openApp(t, { width: 375, ...history });
  const { page, button, itemsOf } = app;
  const laptop = await anotherDevice(app);
  t.after(laptop.close);
  const write = async (
    { page, agenda }: Pick<App, "page" | "agenda">,
    note: string,
  ) => {
    await agenda.getByRole("button", { name: /^Gym 0/ }).click();
    await page.getByRole("button", { name: "Edit block" }).click();
    await unfold(page, "More options");
    await page.getByLabel("Notes").fill(note);
    await page.getByRole("button", { name: "Save", exact: true }).click();
  };
  const noteOf = async () => (await itemsOf()).find((i) => i.id === "gym-0")!;
  const conflict = page.getByRole("alert").getByText(/^Conflict/);

  // Both change the same block. The later one is asked before it replaces.
  await write(laptop, "Laptop: bring the belt");
  await laptop.page.getByLabel("Notes").waitFor({ state: "detached" });
  await write(app, "Phone: bring straps");
  await conflict.getByText(/also changed elsewhere/).waitFor();
  assert.equal(
    await page.getByLabel("Notes").inputValue(),
    "Phone: bring straps",
  );
  assert.equal((await noteOf()).note, "Laptop: bring the belt");
  await button("Save").click();
  await page.getByLabel("Notes").waitFor({ state: "detached" });
  assert.equal((await noteOf()).note, "Phone: bring straps");

  // The laptop is behind now. Its tap is refused once and then works, and the
  // note of the phone is still there.
  await laptop.agenda.getByLabel("Toggle Gym 0").click();
  await laptop.page
    .getByRole("alert")
    .getByText(/^Conflict/)
    .waitFor();
  assert.equal((await noteOf()).status, "Pending");
  await laptop.agenda.getByLabel("Toggle Gym 0").click();
  await laptop.agenda.getByText("1 of 1 complete").waitFor();
  const { note, status } = await noteOf();
  assert.deepEqual([note, status], ["Phone: bring straps", "Done"]);
});

test("without a connection nothing typed is lost, and saving works when it is back", async (t) => {
  const { page, agenda, button, drawer, navigate, itemsOf, recordsOf } =
    await openApp(t, { width: 375, ...history });
  const online = () => page.unroute("**/*");
  const offline = () =>
    page.route("**/*", (route) =>
      route.request().method() === "POST" ? route.abort() : route.continue(),
    );
  const failed = page.getByRole("alert").getByText(/^Save failed/);

  await offline();
  await page.getByRole("button", { name: "Capture", exact: true }).click();
  const capture = page.getByRole("textbox", { name: "Quick capture" });
  await capture.fill("Film idea on the train");
  await page
    .locator("form")
    .getByRole("button", { name: "Save to inbox" })
    .click();
  await failed.waitFor();
  assert.equal(await capture.inputValue(), "Film idea on the train");
  await online();
  await page
    .locator("form")
    .getByRole("button", { name: "Save to inbox" })
    .click();
  await capture.waitFor({ state: "detached" });
  // Once, although it was sent twice.
  const ideas = (await itemsOf()).filter((i) => i.area === "Inbox");
  assert.deepEqual(
    ideas.map((i) => i.title),
    ["Film idea on the train"],
  );

  // A tick that did not save does not look as if it had.
  await offline();
  await agenda.getByLabel("Toggle Gym 0").click();
  await failed.waitFor();
  await agenda.getByText("0 of 1 complete").waitFor();
  await online();
  await agenda.getByLabel("Toggle Gym 0").click();
  await agenda.getByText("1 of 1 complete").waitFor();

  // A form in a drawer.
  await navigate("Health");
  await button("Rides").click();
  await button("+ Log ride").click();
  await drawer.getByLabel("Distance (km)").fill("12.5");
  await drawer.getByLabel("Note").fill("Head wind");
  await offline();
  const save = drawer.getByRole("button", { name: "Save", exact: true });
  await save.click();
  await drawer.getByText(/^Save failed/).waitFor();
  assert.equal(await drawer.getByLabel("Note").inputValue(), "Head wind");
  await online();
  await save.click();
  await drawer.waitFor({ state: "hidden" });
  const made = (await recordsOf("ride")).filter((r) => r.body.km === 12.5);
  assert.deepEqual(
    made.map((r) => r.body.note),
    ["Head wind"],
  );
});

test("a session that ended is refused, and a sign-in beside it saves the form", async (t) => {
  const { page, agenda, button, server, name, navigate } = await openApp(
    t,
    history,
  );
  // The sign-in form is a dialog over this one.
  const drawer = page.locator("dialog.drawer");
  await navigate("Health");
  await button("Rides").click();
  await button("+ Log ride").click();
  await drawer.getByLabel("Distance (km)").fill("33");
  await server.db.query(
    "UPDATE sessions SET expires=now()-interval '1 minute' WHERE owner=(SELECT id FROM users WHERE name=$1)",
    [name],
  );
  const save = drawer.getByRole("button", { name: "Save", exact: true });
  await save.click();
  await drawer.getByText(/^Save failed.*sign in again/).waitFor();
  // The form is still there. Signing in on another tab is enough for it.
  const tab = await page.context().newPage();
  await tab.goto(server.origin);
  await tab.getByLabel("Username").fill(name);
  await tab.getByLabel(/^Password/).fill(password);
  await tab.getByRole("button", { name: "Sign in", exact: true }).click();
  await tab.getByRole("region", { name: "Agenda" }).waitFor();
  await tab.close();
  // Coming back finds the session, and the form to sign in goes by itself.
  const overlay = page.getByRole("dialog", { name: "Sign in again" });
  await overlay.waitFor();
  await page.evaluate(() => dispatchEvent(new Event("focus")));
  await overlay.waitFor({ state: "detached" });
  assert.equal(await drawer.getByLabel("Distance (km)").inputValue(), "33");
  await save.click();
  await drawer.waitFor({ state: "hidden" });
  // The cookie of this test ended as well, so the row itself is asked for.
  const saved = await server.db.query(
    "SELECT 1 FROM records WHERE kind='ride' AND body->>'km'='33' AND owner=(SELECT id FROM users WHERE name=$1)",
    [name],
  );
  assert.equal(saved.rows.length, 1);
  await navigate("Today");
  await agenda.getByText("Gym 0").waitFor();
});

test("putting an old ride right changes that week only, and today is one step away", async (t) => {
  const [app, partner] = [await openApp(t, history), await openApp(t, history)];
  const { page, agenda, button, drawer, navigate } = app;
  // The distance of each of the last weeks, the latest first.
  const weeks = async ({ page, button, navigate }: App) => {
    await navigate("Progress");
    const found: string[] = [];
    for (let n = 0; n < months; n++) {
      if (n) await button("Previous progress week").click();
      // Older weeks are asked for, and show when they are there.
      const km = figure(page, "Cycling");
      await km.filter({ hasText: / km$/ }).waitFor();
      found.push(await km.innerText());
    }
    return found;
  };
  const before = Array.from({ length: months }, (_, n) => 100 + n + " km");
  assert.deepEqual(await weeks(app), before);

  // The ride of eleven weeks ago was longer.
  await navigate("Health");
  await button("Rides").click();
  while (!(await page.getByText("111 km").count())) {
    await button("Earlier rides").click();
    await page.getByText("Loading…").waitFor({ state: "detached" });
  }
  await page.locator("tr", { hasText: "111 km" }).getByRole("button").click();
  await drawer.getByLabel("Distance (km)").fill("151");
  await drawer.getByRole("button", { name: "Save", exact: true }).click();
  await drawer.waitFor({ state: "hidden" });
  await page.getByText("151 km").waitFor();
  const after = before.with(11, "151 km");
  await navigate("Today");
  assert.deepEqual(await weeks(app), after);
  await page.reload();
  assert.deepEqual(await weeks(app), after);
  // The other person has the same rides under the same IDs.
  assert.deepEqual(await weeks(partner), before);

  // Back through the days of the agenda, and to today at once.
  await navigate("Today");
  for (const n of [3, 12, 17]) {
    await dayOf(page).fill(on(-7 * n));
    await agenda.getByText("Gym " + n, { exact: true }).waitFor();
    await agenda.getByText("1 of 1 complete").waitFor();
  }
  await button("Back to today").click();
  await agenda.getByText("Gym 0", { exact: true }).waitFor();
  assert.equal(await dayOf(page).inputValue(), today);
  await agenda.getByLabel("Toggle Gym 0").click();
  await agenda.getByText("1 of 1 complete").waitFor();
});

test("New Year falls into one week of the plan, the list and the figures", async (t) => {
  const [mine, theirs] = await openTwo(t, [
    ride("2026-11-30", 7),
    ride("2026-12-31", 20),
    ride("2027-01-01", 5),
  ]);
  const { page, agenda, button, navigate } = mine;
  await sharePorridge(mine, theirs);
  const at = async (who: typeof mine, time: string) => {
    await who.page.clock.setFixedTime(new Date(time + "+05:30"));
    await who.page.evaluate(() =>
      document.dispatchEvent(new Event("visibilitychange")),
    );
  };
  await mine.send("save", {
    rev: (await mine.read()).rev,
    data: {
      items: [
        block("eve", "Pack bags", "2026-12-31", "09:00"),
        block("year", "Long walk", "2027-01-01", "09:00"),
      ],
      modes: {},
    },
  });
  // Ben plans the dinner of New Year's Day before it is that day.
  const home = await homeOf(theirs);
  const dinner = home.shared.find((s) => s.id === "dinner")!;
  assert(dinner.kind === "dish");
  const { author: _, ...sent } = dinner;
  await theirs.send("share", {
    ...{ home: home.id, rev: home.rev },
    changes: [
      {
        ...{ ...sent, id: "new-year" },
        body: { ...sent.body, title: "New Year soup", day: "2027-01-01" },
      },
    ],
  });
  for (const who of [mine, theirs]) {
    await at(who, "2026-12-31T23:58:00");
    await who.page.reload();
  }
  await agenda.getByText("Pack bags").waitFor();
  assert.equal(await dayOf(page).inputValue(), "2026-12-31");
  await at(mine, "2027-01-01T00:00:10");
  await agenda.getByText("Long walk").waitFor();
  assert.equal(await dayOf(page).inputValue(), "2027-01-01");
  await page.getByText("New Year soup").first().waitFor();

  // Seven days of Planner over the end of the month and the year.
  await navigate("Planner");
  await dayOf(page).fill("2026-12-28");
  await agenda.getByText("Pack bags").waitFor();
  await agenda.getByText("Long walk").waitFor();
  await agenda.getByText("0 of 2 complete").waitFor();

  // Both days are of one week in Food, for both people.
  await at(theirs, "2027-01-01T00:00:10");
  // The porridge is planned on the test day, which can be in the same week.
  const oats = weekOf(monday("2027-01-01")).includes(today) ? "400 g" : "120 g";
  for (const who of [mine, theirs]) {
    await who.openFood("Week");
    const friday = who.page.getByRole("region", {
      name: weekday("2027-01-01"),
    });
    await friday.getByText("New Year soup").waitFor();
    await who.tap("Groceries");
    await who.line("Oats").getByText(oats).waitFor();
  }

  await navigate("Progress");
  await figure(page, "Cycling").filter({ hasText: "25 km" }).waitFor();
  // The end of November is four weeks before.
  for (const km of ["No data", "No data", "No data", "7 km"]) {
    await button("Previous progress week").click();
    await figure(page, "Cycling").filter({ hasText: km }).waitFor();
  }
});
