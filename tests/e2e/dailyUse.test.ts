// An ordinary week of two people, from the first capture to a server that
// starts again on the same database.
import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { test, type TestContext } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { sampleChanges, sampleGif } from "../../scripts/sample.ts";
import { createApp } from "../../src/app.ts";
import { categories } from "../../src/contracts/exercises.ts";
import { lanes, listed } from "../../src/contracts/history.ts";
import { areas, type Item } from "../../src/contracts/plan.ts";
import type { Bodies, Kind, Rec } from "../../src/contracts/records.ts";
import { databaseSchema } from "../../src/schema.ts";
import { planFrom } from "../../web/features/agenda/routines.ts";
import { emptyContent } from "../../web/features/create/plans.ts";
import { routine } from "../../web/features/planner/schedule.ts";
import { monday, weekday, weekOf } from "../../web/shared/dates.ts";
import { block, extras, porridge } from "../fixtures/plan.ts";
import { on, openApp, today, type App, unfold } from "../helpers/app.ts";
import { queryOf } from "../helpers/database.ts";
import {
  dishesOf,
  openTwo,
  sharedOf,
  sharePorridge,
  type Person,
} from "../helpers/household.ts";

const row = <K extends Kind>(
  kind: K,
  id: string,
  body: Bodies[K],
  parent: string | null = null,
) => ({ kind, id, parent, archived: false, body }) as Rec<K>;
const dayOf = (page: App["page"]) => page.getByLabel("Day", { exact: true });
// The test day as a page shows it. The app leaves the year out by its own
// clock, which is not the one that this file runs by.
const shown = new Date(today).toLocaleDateString("en-IN", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
const byId = (a: { id: string }, b: { id: string }) => (a.id < b.id ? -1 : 1);
// Saves the open drawer, which closes when the server has it.
const keep = async ({ drawer }: Pick<App, "drawer">) => {
  await drawer.getByRole("button", { name: "Save", exact: true }).click();
  await drawer.waitFor({ state: "hidden" });
};
// An exercise with a routine that holds only this one.
const exercise = (
  id: string,
  title: string,
  category: "Gym" | "Rehab",
  amount: string,
) => {
  const item = row("library", id, {
    title,
    instructions: "",
    link: "",
    amount,
    minutes: null,
    category,
    demo: "",
  });
  const plan = row("routine", id + "-routine", {
    title: title + " routine",
    area: "Health",
    objective: "",
    steps: [{ item: id, amount: "", minutes: null }],
  });
  return [item, plan] as const;
};

test("a week is captured, planned, corrected and still there on every day", async (t) => {
  const app = await openApp(t, {
    items: [
      block("before", "Gym before", on(-10), "18:00", { status: "Done" }),
      block("year", "Gym last year", on(-400), "18:00", { status: "Done" }),
    ],
  });
  const { page, agenda, button, drawer, navigate, itemsOf } = app;
  const status = page.getByRole("status").getByText("Saved");

  // Two ideas and two tasks. One of the tasks was for yesterday.
  for (const [n, idea] of ["Film idea", "Gift for Asha"].entries()) {
    await button("Quick capture").click();
    await page.getByRole("textbox", { name: "Quick capture" }).fill(idea);
    await button("Save to inbox").click();
    await button("Inbox " + (n + 1)).waitFor();
  }
  for (const [title, date] of [
    ["Pay electricity", on(-1)],
    ["Call plumber", today],
  ]) {
    await button("+ New entry").click();
    await page.getByLabel("Title", { exact: true }).fill(title);
    await page.getByLabel("Date", { exact: true }).fill(date);
    await button("Save").click();
    await page.getByLabel("Title", { exact: true }).waitFor({
      state: "detached",
    });
  }
  const late = page
    .locator("details")
    .filter({ hasText: "Unfinished from earlier" });
  await late.getByText("Unfinished from earlier · 1").click();
  await late.getByRole("button", { name: /^Pay electricity/ }).click();
  await drawer.getByRole("button", { name: /^Add to today/ }).click();
  await page.keyboard.press("Escape");
  await late.waitFor({ state: "detached" });
  await agenda.getByText("0 of 2 complete").waitFor();

  // The rest of this week from the workday template. A preview saves nothing.
  const ahead = weekOf(monday(today)).filter((d) => d >= today);
  const count = ahead.length * 7;
  await navigate("Planner");
  await button("Plan week").click();
  const week = page.getByRole("region", { name: "Week plan" });
  // It opens on the week to come.
  await button("Previous week").click();
  await week
    .getByRole("region", { name: weekday(today) })
    .getByText(shown)
    .waitFor();
  await unfold(page, "Fill this week");
  await week.getByLabel("Template").selectOption("Work");
  await unfold(page, "Fill this week");
  await button("Add template").click();
  await week.getByText(`${count} new blocks`).waitFor();
  assert.equal((await itemsOf()).length, 6);
  await button("Confirm week").click();
  await week.getByText("No changes to confirm.").waitFor();
  const planned = (await itemsOf()).filter((i) => i.kind === "routine");
  assert.deepEqual(
    planned.toSorted(byId),
    // As JSON keeps it, which has no undefined.
    JSON.parse(
      JSON.stringify(ahead.flatMap((d) => routine(d, "Normal")).toSorted(byId)),
    ),
  );
  assert.equal(planned.length, count);

  // An accidental removal is undone at once, and another one restored later.
  await navigate("Today");
  const before = await itemsOf();
  await agenda.getByText("0 of 9 complete").waitFor();
  const remove = async () => {
    await agenda.getByRole("button", { name: /^Call plumber/ }).click();
    await unfold(page, "More actions");
    await drawer.getByRole("button", { name: "Remove", exact: true }).click();
    await page.getByText("Call plumber removed.").waitFor();
    await agenda.getByText("0 of 8 complete").waitFor();
  };
  await remove();
  await button("Undo").click();
  await agenda.getByText("0 of 9 complete").waitFor();
  assert.deepEqual(await itemsOf(), before);
  await remove();
  await page.reload();
  await agenda.getByText("0 of 8 complete").waitFor();
  assert.equal(await agenda.getByText("Call plumber").count(), 0);
  await navigate("Planner");
  await button("Removed entries").click();
  await button("Restore Call plumber").click();
  await page.getByText("No removed entries.").waitFor();
  assert.deepEqual(await itemsOf(), before);
  await navigate("Today");
  await agenda.getByLabel("Toggle Call plumber").click();
  await status.waitFor();
  await agenda.getByText("1 of 9 complete").waitFor();

  // All of it after a reload, and then back through the days.
  await page.reload();
  await agenda.getByText("1 of 9 complete").waitFor();
  await agenda.getByText("Pay electricity").waitFor();
  assert.deepEqual(
    (await itemsOf())
      .filter((i) => i.kind !== "routine")
      .map((i) => [i.title, i.area, i.date, i.status])
      .toSorted(),
    [
      ["Call plumber", "Planner", today, "Done"],
      ["Film idea", "Inbox", "", "Pending"],
      ["Gift for Asha", "Inbox", "", "Pending"],
      ["Gym before", "Health", on(-10), "Done"],
      ["Gym last year", "Health", on(-400), "Done"],
      ["Pay electricity", "Planner", today, "Pending"],
    ],
  );
  await dayOf(page).fill(on(-10));
  await agenda.getByText("Gym before").waitFor();
  await agenda.getByText("1 of 1 complete").waitFor();
  await dayOf(page).fill(on(-400));
  await agenda.getByText("Gym last year").waitFor();
  assert.equal(await agenda.getByRole("article").count(), 1);
  await button("Back to today").click();
  await agenda.getByText("1 of 9 complete").waitFor();
  await navigate("Planner");
  await agenda.getByText(`1 of ${count + 2} complete`).waitFor();
  // Planner goes back by seven days, over the ones that hold nothing.
  await button("Earlier entries").click();
  await agenda.getByText("No entries here.").waitFor();
  assert.equal(await dayOf(page).inputValue(), on(-7));
  await button("Earlier entries").click();
  await agenda.getByText("Gym before").waitFor();
  assert.equal(await agenda.getByRole("article").count(), 1);
  await dayOf(page).fill(on(-393));
  await agenda.getByText("No entries here.").waitFor();
  await button("Earlier entries").click();
  await agenda.getByText("Gym last year").waitFor();
  assert.equal(await agenda.getByRole("article").count(), 1);
  assert.equal(await button("Earlier entries").count(), 0);
});

// The same weekday of last week, for the changes that Progress shows.
const lastWeek = [
  row("checkin", "checkin-" + on(-7), {
    day: on(-7),
    kg: 79.4,
    life: null,
    foodComplete: false,
    dayType: "",
  }),
  row("ride", "ride-before", {
    day: on(-7),
    time: "",
    km: 30,
    minutes: null,
    power: null,
    entry: "",
    note: "",
  }),
  row("sleep", "sleep-" + on(-7), {
    day: on(-7),
    minutes: 400,
    bed: "",
    wake: "",
    quality: null,
    note: "",
  }),
];

test("Progress shows exactly the training, sleep and recalls that were logged", async (t) => {
  const app = await openApp(t, {
    items: [
      block("gym", "Gym session", today, "07:00"),
      block("rehab", "Knee session", today, "08:00"),
    ],
    records: [
      ...exercise("press", "Floor press", "Gym", "3 × 8"),
      ...exercise("bridge", "Glute bridge", "Rehab", "2 × 10"),
      ...lastWeek,
    ],
  });
  const { page, agenda, button, drawer, navigate, recordsOf } = app;

  // One session each at the gym and for the knee, set by set.
  for (const [title, name, sets] of [
    [
      "Gym session",
      "Floor press routine",
      [
        ["8", "40"],
        ["8", "42.5"],
        ["6", "45"],
      ],
    ],
    [
      "Knee session",
      "Glute bridge routine",
      [
        ["10", ""],
        ["9", ""],
      ],
    ],
  ] as const) {
    await agenda.getByRole("button", { name: new RegExp("^" + title) }).click();
    await drawer.getByLabel("Routine").selectOption(name);
    await drawer.getByRole("button", { name: "Attach routine" }).click();
    await drawer.getByRole("button", { name: "Start routine" }).click();
    for (const [n, [reps, load]] of sets.entries()) {
      await drawer.getByLabel(`Set ${n + 1} Reps`).fill(reps);
      await drawer.getByLabel(`Set ${n + 1} Load (kg)`).fill(load);
    }
    await drawer.getByRole("button", { name: "Save and continue" }).click();
    await drawer.getByRole("button", { name: "Mark block done" }).click();
    await drawer.getByRole("button", { name: "Mark block pending" }).waitFor();
    await page.keyboard.press("Escape");
  }
  await agenda.getByText("2 of 2 complete").waitFor();
  const kg = (reps: number, load: number | null) => ({
    ...{ reps, load, unit: "kg", seconds: null },
  });
  assert.deepEqual(
    (await recordsOf("progress")).map((r) => [
      r.body.state,
      r.body.day,
      r.body.sets,
    ]),
    [
      ["Done", today, [kg(8, 40), kg(8, 42.5), kg(6, 45)]],
      ["Done", today, [kg(10, null), kg(9, null)]],
    ],
  );

  await navigate("Health");
  await button("Rides").click();
  for (const km of ["24.2", "10.5"]) {
    await button("+ Log ride").click();
    await drawer.getByLabel("Distance (km)").fill(km);
    await keep(app);
    await page.getByText(km + " km").waitFor();
  }
  await button("Sleep").click();
  await button("+ Log sleep").click();
  await drawer.getByLabel("Hours asleep").fill("7");
  await drawer.getByLabel("Minutes", { exact: true }).fill("20");
  await keep(app);
  await page.getByText(/^Average 7 h 20 min over 1/).waitFor();

  // One recall of two is right.
  await navigate("Learn");
  for (const [title, answer] of [
    ["Binary search", "Got it"],
    ["Bloom filter", "Missed, retry tomorrow"],
  ]) {
    await button("+ New topic").click();
    await drawer.getByLabel("Subject").fill("DSA");
    await drawer.getByLabel("Term or topic").fill(title);
    await drawer.getByLabel("Cue").fill(`What is ${title.length} long?`);
    await drawer.getByLabel(/^Learned on/).fill(on(-1));
    await keep(app);
    await button(`What is ${title.length} long?`).click();
    await drawer.getByRole("button", { name: "Show answer" }).click();
    await drawer.getByText(title, { exact: true }).waitFor();
    await drawer.getByRole("button", { name: answer }).click();
    await drawer.getByText(/^(Recalled|Missed) · Cue to term/).waitFor();
    await page.keyboard.press("Escape");
  }
  await page.getByText("Nothing due today.").waitFor();

  await navigate("Progress");
  await button("+ Daily check-in").click();
  await drawer.getByLabel("Weight (kg)").fill("78.4");
  await keep(app);
  const figures = async () => {
    const rows = page.locator("button.pg-row");
    await rows.first().waitFor();
    return Object.fromEntries(
      await rows.evaluateAll((all) =>
        all.map((el) => {
          const value = el.querySelector("b")!;
          const change = value.nextElementSibling!;
          // The name has the measure in small print after it.
          const name = el.querySelector("small")!.previousSibling!;
          return [name.textContent, [value.textContent, change.textContent]];
        }),
      ),
    );
  };
  // The rest has no row of its own before something is logged.
  const expected = {
    "Body weight": ["78.4 kg", "−1 kg"],
    Cycling: ["34.7 km", "+4.7 km"],
    Strength: ["45 kg", ""],
    Rehab: ["100%", ""],
    Sleep: ["7h 20m", "+40 min"],
    Learning: ["50%", ""],
  };
  assert.deepEqual(await figures(), expected);
  await page.reload();
  await navigate("Progress");
  assert.deepEqual(await figures(), expected);

  // The records behind the figures are the ones above and no others.
  for (const [name, coverage, lines] of [
    ["Cycling", "2 rides", ["24.2 km", "10.5 km"]],
    ["Strength", "1 sessions", ["8 × 40 kg, 8 × 42.5 kg, 6 × 45 kg"]],
    ["Rehab", "1 of 1 due sessions", ["Done · 1 of 1 exercises"]],
    ["Sleep", "1 nights", ["7h 20m"]],
    [
      "Learning",
      "1 of 2 recalls",
      ["10:00 · Cue to term · Passed", "10:00 · Cue to term · Missed"],
    ],
  ] as const) {
    await page.locator("button.pg-row", { hasText: name }).click();
    await page.getByText(new RegExp(`^${coverage} · `)).waitFor();
    await button("View records ↗").click();
    assert.deepEqual(
      await drawer.locator("section").first().locator("p").allInnerTexts(),
      lines.map((line) => `${shown} · ${line}`),
    );
    await page.keyboard.press("Escape");
  }
  // Last week holds what was logged then.
  await button("Previous progress week").click();
  await page.locator("button.pg-row", { hasText: "30 km" }).waitFor();
  const { Cycling, Sleep, "Body weight": weight } = await figures();
  assert.deepEqual(
    [Cycling[0], Sleep[0], weight[0]],
    ["30 km", "6h 40m", "79.4 kg"],
  );
});

test("two people share a dinner and a list, and each keeps a food log", async (t) => {
  const [mine, theirs] = await openTwo(t);
  await Promise.all([mine.openFood("Week"), theirs.openFood("Week")]);
  await mine.tap("Start a household");
  await mine.tap("Invite your partner");
  const code = await mine.page.locator(".code").innerText();
  await theirs.page.getByLabel("Code from your partner").fill(code);
  await theirs.tap("Join household");
  for (const [who, other] of [
    [theirs, mine],
    [mine, theirs],
  ]) {
    // Looking at the page again asks for what is new.
    await who.page.evaluate(() =>
      document.dispatchEvent(new Event("visibilitychange")),
    );
    await who.page
      .getByText(new RegExp("^You share this plan .* " + other.name))
      .waitFor();
  }
  await mine.tap("Add a meal on " + weekday(today));
  await mine.pick("Test porridge");
  await mine.more();
  await mine.drawer.getByLabel("Portions for " + theirs.name).fill("0.5");
  await mine.drawer
    .getByRole("combobox", { name: "Meal" })
    .selectOption("Dinner");
  await mine.press("Save");
  await mine.drawer.waitFor({ state: "hidden" });

  // One list, and a tick on one phone arrives on the other.
  await Promise.all([mine.tap("Groceries"), theirs.tap("Groceries")]);
  for (const who of [mine, theirs]) {
    await who.line("Oats").getByText("120 g", { exact: true }).waitFor();
    await who.line("Milk").getByText("300 ml", { exact: true }).waitFor();
    assert.equal(await who.page.locator(".groceries li").count(), 2);
  }
  await mine.line("Oats").getByRole("checkbox").check();
  await theirs.line("Milk").getByRole("checkbox").check();
  // Each sees who else bought something, and nothing about their own ticks.
  await Promise.all(
    (
      [
        [mine, "Milk", theirs],
        [theirs, "Oats", mine],
      ] as const
    ).map(async ([who, food, other]) => {
      await who.list.getByText("2 of 2 bought").waitFor();
      await who
        .line(food)
        .getByText("Bought by " + other.name)
        .waitFor();
      assert.equal(await who.list.getByText(/Bought by/).count(), 1);
    }),
  );

  // Dinner is logged by one of them, with a snack and a target.
  const { page, drawer } = mine;
  await mine.navigate("Today");
  const dinnerOf = (who: Person) =>
    who.page
      .getByRole("region", { name: "Meals" })
      .getByRole("button", { name: /^Test porridge/ });
  await dinnerOf(mine).click();
  await mine.press("Log food");
  await mine.drawer.waitFor({ state: "hidden" });
  await mine.navigate("Health");
  await mine.tap("Food");
  await mine.tap("+ Log other food");
  await mine.dish().fill("Peanut toast");
  await mine.more();
  await mine.press("+ Add ingredient");
  const toast = drawer.getByRole("group", { name: "Ingredient 1" });
  await toast.getByLabel("Name").fill("Toast");
  await toast.getByLabel("Quantity").fill("50");
  await toast.getByText(/^Nutrition for/).click();
  for (const [label, value] of [
    ["Calories", "135"],
    ["Protein", "8.1"],
    ["Carbohydrates", "20"],
    ["Fat (g)", "2.5"],
    ["Fibre", "3"],
  ])
    await toast.getByLabel(label).fill(value);
  await keep(mine);
  await mine.tap("Set targets");
  await drawer.getByLabel("Calories").fill("2100");
  await drawer.getByLabel("Protein").fill("20");
  await keep(mine);
  // 314 and 135 kcal, 12.9 and 8.1 g of protein. The fibre of milk is unknown.
  const totals = page.getByRole("table", { name: "Day totals" });
  const total = (name: string) =>
    totals.getByRole("row", { name: new RegExp("^" + name) }).innerText();
  await totals.getByText("2100 kcal").waitFor();
  assert.match(await total("Calories"), /2100 kcal\s+314 kcal\s+449 kcal$/);
  assert.match(await total("Protein"), /20 g\s+12\.9 g\s+21 g$/);
  assert.match(await total("Fat"), /Not set\s+3\.5 g\s+6 g$/);
  assert.match(await total("Fibre"), /8 g\s+1 missing$/);
  await mine.navigate("Progress");
  await mine.tap("+ Daily check-in");
  await drawer.getByLabel("Food fully logged").selectOption("Yes");
  await keep(mine);
  const protein = page.locator("button.pg-row", { hasText: "Nutrition" });
  await protein.locator("b", { hasText: /^100%$/ }).waitFor();
  await protein.click();
  await mine.tap("View records ↗");
  await drawer.getByText(shown + " · 21 of 20 g", { exact: true }).waitFor();
  await page.keyboard.press("Escape");

  // After a reload the meal and the list are shared, and the log is not.
  await Promise.all([mine.page.reload(), theirs.page.reload()]);
  await dinnerOf(mine).getByText("1 portion · Shared · Logged").waitFor();
  await dinnerOf(theirs)
    .getByText("0.5 portions · Shared · Not logged")
    .waitFor();
  assert.deepEqual((await theirs.read()).records, []);
  assert.deepEqual(await dishesOf(theirs), await dishesOf(mine));
  assert.equal((await sharedOf(theirs, "tick")).length, 2);
  await theirs.openFood("Groceries");
  await theirs.list.getByText("2 of 2 bought").waitFor();
});

// One private row for every screen, each with the name of its owner in it.
function privateWeek(who: string, kg: number) {
  const id = who.toLowerCase();
  const task = (key: string, area: string, more: Partial<Item> = {}): Item => ({
    ...{ id: id + key, title: `${who} ${key}`, area, date: today, time: "" },
    ...{ status: "Pending", note: "" },
    ...more,
  });
  const session = block(id + "-session", who + " session", today, "07:00");
  const items = [
    session,
    task("idea", "Inbox", { date: "" }),
    task("sketch", "Create"),
    task("errand", "Life"),
    task("mistake", "Life", { removed: today }),
    task("past", "Life", { date: on(-400), status: "Done" }),
  ];
  const [press, pressRoutine] = exercise(
    id + "-press",
    who + " press",
    "Gym",
    "1 × 8",
  );
  const plan = planFrom(pressRoutine, [press], session);
  const known = { day: today, time: "", note: who + " note" };
  const food = { ...known, slot: "Lunch", portions: 1 } as const;
  const eaten = porridge.body.items.map((i) => ({
    ...i,
    name: `${who} ${i.name}`,
  }));
  const records: Rec[] = [
    press,
    pressRoutine,
    plan,
    row(
      "progress",
      plan.id + "-" + plan.body.steps[0].key,
      {
        step: plan.body.steps[0].key,
        state: "Done",
        actual: "",
        note: who + " note",
        day: today,
        sets: [{ reps: 8, load: 40, unit: "kg", seconds: null }],
      },
      plan.id,
    ),
    row("content", id + "-film", emptyContent(who + " film")),
    row("ride", id + "-ride", {
      ...known,
      ...{ km: 20, minutes: null, power: null, entry: "" },
    }),
    row("sleep", "sleep-" + today, {
      ...{ day: today, minutes: 400, bed: "", wake: "", quality: null },
      note: who + " note",
    }),
    row("symptom", id + "-knee", {
      ...known,
      ...{ area: who + " knee", type: "Pain", severity: 2, when: "" },
      entry: "",
    }),
    row("topic", id + "-topic", {
      ...{ subject: "DSA", title: who + " topic", cue: "", learned: on(-1) },
      ...{ minutes: null, confidence: null, notebook: "", link: "" },
      mistakes: "",
    }),
    { ...porridge, id: id + "-soup", body: { ...porridge.body } },
    row("food", id + "-toast", {
      ...food,
      title: who + " toast",
      items: eaten,
      origin: "typed",
    }),
    row("drink", id + "-tea", {
      ...known,
      ...{ title: who + " tea", ml: 200, sodium: null, potassium: null },
      magnesium: null,
    }),
    row("checkin", "checkin-" + today, {
      ...{ day: today, kg, life: null, foodComplete: false, dayType: "" },
    }),
    row("reflection", "reflection-" + monday(today), {
      day: monday(today),
      note: who + " reflection",
    }),
    row("posting", id + "-job", {
      ...{ role: who + " role", company: who + " Works", city: "", work: "" },
      ...{ pay: "", source: "", provider: "", externalId: "" },
      url: `https://jobs.example/${id}`,
      canonical: `jobs.example/${id}`,
      ...{ description: "", gaps: "", notes: "" },
    }),
  ];
  const soup = records.find((r) => r.kind === "recipe") as Rec<"recipe">;
  soup.body.title = who + " soup";
  return { id, items, records };
}

// Every answer that the server has for this person, asked for with IDs of
// someone else where a request takes one.
async function answersFor(app: Person, other: string) {
  const { server, cookie, send } = app;
  const account = await app.read();
  const texts: Record<string, string> = {
    read: JSON.stringify(account),
    home: JSON.stringify(await send("home", { from: "0001-01-01" })),
  };
  const history = async (body: { view: string } & Record<string, unknown>) => {
    let all = "";
    for (let after: string | null | undefined; after !== null;) {
      const page = await send("history", { ...body, after });
      all += JSON.stringify(page);
      after = page.next ?? null;
    }
    texts[JSON.stringify(body)] = all;
  };
  const all = Object.keys(lanes);
  await history({ view: "period", lanes: all, from: on(-399), to: today });
  await history({ view: "period", lanes: all, from: on(-400), to: on(-400) });
  for (const kind of listed)
    await history({ view: "list", kind, before: on(1) });
  await history({ view: "entries", removed: true });
  await history({ view: "entries", text: other });
  for (const area of areas)
    await history({ view: "entries", area, from: today });
  await history({ view: "topic", id: other + "-topic" });
  await history({ view: "career" });
  await history({ view: "weeks", before: on(7) });
  for (const category of categories)
    await history({ view: "exercises", category });
  await history({ view: "exercise", item: other + "-press" });
  const file = await fetch(server.origin + "/export?account=" + account.id, {
    headers: { cookie },
  });
  assert.equal(file.status, 200);
  texts.export = await file.text();
  return texts;
}

test("neither person ever gets a private record of the other", async (t) => {
  const people = await openTwo(t);
  const [mine, theirs] = people;
  const { dinner } = await sharePorridge(mine, theirs);
  const names = ["Aster", "Birch"] as const;
  const files: string[] = [];
  for (const [n, who] of people.entries()) {
    const { items, records } = privateWeek(names[n], 70.1 + 10 * n);
    const { rev } = await who.read();
    await who.send("save", { rev, data: { items, modes: {} } });
    await who.send("track", {
      rev: (await who.read()).rev,
      changes: records,
    });
    const gif = Buffer.concat([
      sampleGif(),
      Buffer.from(n ? "birch" : "aster"),
    ]);
    const name = names[n].toLowerCase() + "-clip.gif";
    const sent = await who.server.upload(gif, who.cookie, name);
    assert.equal(sent.status, 200);
    files.push((await sent.json()).id);
  }

  for (const [n, who] of people.entries()) {
    const [own, foreign] = [names[n], names[1 - n]];
    // Each person's own rows are in the answers, so the search for the others
    // would find them.
    const answers = await answersFor(who, foreign.toLowerCase());
    for (const [asked, text] of Object.entries(answers))
      if (asked.includes('"text"') || asked.includes('"topic"'))
        // The question names the other person, the answer does not.
        assert(!text.includes(own), asked);
    for (const kept of [answers.read, answers.export])
      for (const word of ["idea", "session", "toast", "knee", "reflection"])
        assert(kept.includes(`${own} ${word}`), word);
    const removed = answers['{"view":"entries","removed":true}'];
    assert(removed.includes(own + " mistake"));
    for (const [asked, text] of Object.entries(answers))
      assert(!new RegExp(foreign, "i").test(text), asked);
    for (const shared of [answers.read, answers.home, answers.export])
      assert(new RegExp(`"id" ?: ?"${dinner.id}"`).test(shared));
    const clip = (id: string) =>
      fetch(`${who.server.origin}/media/${id}`, {
        headers: { cookie: who.cookie },
      });
    assert.equal((await clip(files[n])).status, 200);
    assert.equal((await clip(files[1 - n])).status, 404);
  }

  await Promise.all(
    people.map(async (who, n) => {
      const { page, navigate, tap } = who;
      const [own, foreign] = [names[n], names[1 - n]];
      await page.setViewportSize({ width: 1320, height: 900 });
      await page.reload();
      // Waits for what is this person's own, then looks for the other's.
      const shows = async (text: string) => {
        await page
          .getByRole("main")
          .getByText(text)
          .filter({ visible: true })
          .first()
          .waitFor();
        const html = await page.content();
        assert(!new RegExp(foreign, "i").test(html), text);
      };
      await shows(own + " session");
      await page
        .getByRole("region", { name: "Meals" })
        .getByRole("article")
        .filter({ hasText: "Dinner" })
        .getByRole("button", { name: /Test porridge.*Shared/ })
        .waitFor();
      await navigate("Planner");
      await shows(own + " errand");
      await tap("Search");
      const search = page.getByRole("searchbox");
      await search.fill(own);
      await shows(own + " past");
      await search.fill(foreign);
      await page.getByText("No matching entries.").waitFor();
      assert.equal(
        await page
          .getByRole("region", { name: "Agenda" })
          .getByRole("article")
          .count(),
        0,
      );
      await search.fill("");
      await tap("Removed entries");
      await shows(own + " mistake");
      await tap("Inbox 1");
      await shows(own + " idea");
      for (const [area, text] of [
        ["Learn", "topic"],
        ["Career", "Works"],
        ["Create", "film"],
        ["Life", "errand"],
      ]) {
        await navigate(area);
        await shows(`${own} ${text}`);
      }
      await navigate("Create");
      await tap("Create entries");
      await shows(own + " sketch");
      await navigate("Health");
      for (const [tab, text] of [
        ["Rides", "note"],
        ["Gym", "press"],
        ["Rehab", "knee"],
        ["Sleep", "note"],
        ["Food", "toast"],
      ]) {
        await tap(tab);
        await shows(`${own} ${text}`);
      }
      await navigate("Meals");
      await shows("Test porridge");
      await tap("Groceries");
      await who.line("Oats").getByText("280 g").waitFor();
      await shows("Oats");
      await navigate("Progress");
      await shows(n ? "80.1 kg" : "70.1 kg");
      assert.equal(await page.getByText(n ? "70.1" : "80.1").count(), 0);
      await tap("Review");
      await shows(own + " reflection");
    }),
  );
});

// Every row of every table, whatever the app makes of it.
async function rowsOf(db: PGlite) {
  const { rows: tables } = await db.query<{ name: string }>(
    "SELECT table_name AS name FROM information_schema.tables WHERE table_schema='public' ORDER BY 1",
  );
  const all: Record<string, string[]> = {};
  for (const { name } of tables) {
    const { rows } = await db.query<{ row: string }>(
      `SELECT to_jsonb(x)::text AS row FROM "${name}" x ORDER BY 1`,
    );
    all[name] = rows.map((r) => r.row);
  }
  return all;
}

// Another server on what the first one wrote. The database is opened again
// from its files and set up as at every start, so nothing in memory is left.
async function restart(t: TestContext, from: PGlite) {
  const db = new PGlite({ loadDataDir: await from.dumpDataDir("none") });
  for (const sql of databaseSchema) await db.query(sql);
  const server = createServer().listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(async () => {
    server.closeAllConnections();
    server.close();
    await db.close();
  });
  const address = server.address();
  assert(address && typeof address === "object");
  const origin = "http://127.0.0.1:" + address.port;
  const settings = { origin, invitation: "", demo: true, model: null };
  server.on("request", createApp(queryOf(db), settings));
  return { db, origin };
}

test("everything is there after the server starts again", async (t) => {
  const [mine, theirs] = await openTwo(t, [
    ...sampleChanges(today),
    ...extras(today),
    ...lastWeek,
  ]);
  const { page, drawer } = mine;
  await sharePorridge(mine, theirs);
  const file = await mine.server.upload(sampleGif(), mine.cookie);
  assert.equal(file.status, 200);
  const { id: clip } = await file.json();

  // The last things that people did before it stopped.
  await page.getByText("+ Add workday").click();
  await mine.agenda.getByText("0 of 7 complete").waitFor();
  await mine.agenda.getByLabel("Toggle Cycling").click();
  await mine.agenda.getByText("1 of 7 complete").waitFor();
  await mine.agenda.getByRole("button", { name: /^Family time/ }).click();
  await unfold(page, "More actions");
  await mine.press("Remove");
  await page.getByText("Family time removed.").waitFor();
  await mine.openFood("Groceries");
  await mine.line("Oats").getByRole("checkbox").check();
  await mine.list.getByText("1 of 2 bought").waitFor();
  await theirs.openFood("Groceries");
  await theirs.list.getByText("1 of 2 bought").waitFor();
  await theirs.navigate("Progress");
  await theirs.tap("+ Daily check-in");
  await theirs.drawer.getByLabel("Weight (kg)").fill("61.3");
  await keep(theirs);
  await drawer.waitFor({ state: "hidden" });
  // Closed pages send nothing more, so what follows compares two still ones.
  await Promise.all([
    page.goto("about:blank"),
    theirs.page.goto("about:blank"),
  ]);

  const before = await rowsOf(mine.server.db);
  for (const table of [
    ...["users", "sessions", "entries", "records", "media"],
    ...["households", "members", "shared_records"],
  ])
    assert(before[table].length, table);
  const { db, origin } = await restart(t, mine.server.db);
  assert.deepEqual(await rowsOf(db), before);
  for (const { cookie, read } of [mine, theirs]) {
    const { id } = await read();
    const exported = async (at: string, cookie: string) =>
      (
        await fetch(at + "/export?account=" + id, { headers: { cookie } })
      ).text();
    assert.equal(
      await exported(origin, cookie),
      await exported(mine.server.origin, cookie),
    );
  }
  const media = await fetch(`${origin}/media/${clip}`, {
    headers: { cookie: mine.cookie },
  });
  assert.deepEqual(Buffer.from(await media.arrayBuffer()), sampleGif());

  // Both are still signed in, and see what they left.
  await Promise.all([page.goto(origin), theirs.page.goto(origin)]);
  await mine.agenda.getByText("1 of 6 complete").waitFor();
  assert.equal(await mine.agenda.getByText("Family time").count(), 0);
  await mine.openFood("Groceries");
  await mine.list.getByText("1 of 2 bought").waitFor();
  assert(await mine.line("Oats").getByRole("checkbox").isChecked());
  await theirs.openFood("Groceries");
  await theirs
    .line("Oats")
    .getByText("Bought by " + mine.name)
    .waitFor();
  await theirs.navigate("Progress");
  await theirs.page.locator("button.pg-row", { hasText: "61.3 kg" }).waitFor();
  // And saving goes on where it stopped.
  await mine.navigate("Planner");
  await mine.tap("Removed entries");
  await mine.tap("Restore Family time");
  await page.getByText("No removed entries.").waitFor();
  await mine.navigate("Today");
  await mine.agenda.getByText("1 of 7 complete").waitFor();
  const family = (await rowsOf(db)).entries.filter((r) =>
    r.includes('"title": "Family time"'),
  );
  assert(family.length && family.every((r) => r.includes('"removed": null')));
});
