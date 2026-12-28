import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { lifted, logsOf, planOf, session } from "../fixtures/replaced.ts";
import type { Rec } from "../../src/contracts/records.ts";
import { on, openApp, today } from "../helpers/app.ts";

const exercise = (id: string, title = id): Rec => ({
  kind: "library",
  id,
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
});
const routine = (id: string, item: string, title: string): Rec[] => [
  exercise(item, title),
  {
    kind: "routine",
    id,
    parent: null,
    archived: false,
    body: {
      title: "Routine of " + title,
      area: "Health",
      objective: "",
      steps: [{ item, amount: "", minutes: null }],
    },
  },
];

test("a logged step keeps its date until the date itself is edited", async (t) => {
  // Two sessions nine days ago, one with work in it, and both still open.
  const [gym, rehab] = [session("gym", on(-9)), session("rehab", on(-9))];
  const plan = planOf("gym-plan", gym, "Gym", ["Press", "Row", "Squat"]);
  const other = planOf("rehab-plan", rehab, "Rehab", ["Bridge", "Clam"]);
  const { page, button, drawer, navigate, recordsOf } = await openApp(t, {
    width: 375,
    items: [gym, rehab],
    records: [
      ...routine("routine", "Press", "Press"),
      ...["Row", "Squat", "Bridge", "Clam"].map((title) => exercise(title)),
      plan,
      other,
      // Logged a day after the block, which is also a date to keep.
      ...logsOf(plan, on(-8), [{ sets: lifted(60) }, { state: "Partial" }]),
    ],
  });
  const logOf = async (id: string) =>
    (await recordsOf("progress")).find((r) => r.id === id)?.body;
  const saved = () =>
    page.waitForResponse((r) => r.url().endsWith("/track") && r.ok());
  const openBlock = async (name: string) => {
    await navigate("Planner");
    await page.getByLabel("Day", { exact: true }).fill(on(-9));
    await page
      .getByRole("article")
      .filter({ hasText: name })
      .getByRole("button", { name: new RegExp("^" + name) })
      .first()
      .click();
  };
  await openBlock("Session gym");
  const tick = (title: string) =>
    Promise.all([saved(), button("Step done: " + title).click()]);
  await tick("Press");
  assert.equal((await logOf("gym-plan-1"))?.day, on(-8));
  await tick("Press");
  const press = await logOf("gym-plan-1");
  assert.equal(press?.state, "Done");
  assert.equal(press.day, on(-8));
  assert.deepEqual(press.sets, lifted(60));
  // A first tick belongs to the day of the block.
  await tick("Squat");
  assert.equal((await logOf("gym-plan-3"))?.day, on(-9));

  // Correcting a log leaves its date alone. Editing the date moves it.
  await button("Log step: Row").click();
  const date = drawer.getByLabel("Date");
  assert.equal(await date.inputValue(), on(-8));
  await drawer.getByLabel("Note").fill("Felt heavy");
  await Promise.all([saved(), button("Save").click()]);
  assert.equal((await logOf("gym-plan-2"))?.day, on(-8));
  await button("Log step: Row").click();
  await date.fill(on(-7));
  await Promise.all([saved(), button("Save").click()]);
  assert.equal((await logOf("gym-plan-2"))?.day, on(-7));
  await page.keyboard.press("Escape");

  // The same for rehab, step by step.
  await openBlock("Session rehab");
  await button("Start routine").click();
  assert.equal(await date.inputValue(), on(-9));
  await Promise.all([saved(), button("Save and continue").click()]);
  assert.equal((await logOf("rehab-plan-1"))?.day, on(-9));
  await drawer.getByText("Step 2 of 2").waitFor();
  await Promise.all([saved(), button("Skip step").click()]);
  const skipped = await logOf("rehab-plan-2");
  assert.equal(skipped?.state, "Skipped");
  assert.equal(skipped.day, on(-9));
  // Skipping a step that was logged keeps its date and what was done.
  await button("Previous step").click();
  await button("Previous step").click();
  await Promise.all([saved(), button("Skip step").click()]);
  assert.equal((await logOf("rehab-plan-1"))?.day, on(-9));
});

test("a step ticked before its day is logged today", async (t) => {
  const early = session("early", on(1));
  const { page, button, navigate, recordsOf } = await openApp(t, {
    items: [early],
    records: [
      ...routine("routine", "Press", "Press"),
      planOf("plan", early, "Gym", ["Press"]),
    ],
  });
  await navigate("Planner");
  await page.getByLabel("Day", { exact: true }).fill(on(1));
  await page
    .getByRole("button", { name: /^Session early/ })
    .first()
    .click();
  await Promise.all([
    page.waitForResponse((r) => r.url().endsWith("/track") && r.ok()),
    button("Step done: Press").click(),
  ]);
  assert.equal((await recordsOf("progress"))[0].body.day, today);
});

test("replacing a plan keeps its work in Health, Progress and the export", async (t) => {
  const gym = session("gym", today);
  const plan = planOf("plan", gym, "Gym", ["press"]);
  // A plan replaced earlier the same day, with the same exercise.
  const first = planOf("first", gym, "Gym", ["press"], true);
  const { page, button, agenda, drawer, navigate, recordsOf, snapshot } =
    await openApp(t, {
      width: 375,
      items: [gym],
      records: [
        ...routine("routine", "press", "Bench press"),
        ...routine("rowing", "row", "Seated row"),
        first,
        ...logsOf(first, today, [{ sets: lifted(50) }]),
        plan,
        ...logsOf(plan, today, [{ sets: lifted(60) }]),
      ],
    });
  await agenda.getByRole("button", { name: /^Session gym/ }).click();
  await drawer.getByText("Change plan or links").click();
  await drawer.getByText(/stay on record/).waitFor();
  await drawer.getByLabel("Routine").selectOption("Routine of Seated row");
  await snapshot("replace-plan");
  await button("Replace plan").click();
  await drawer.getByText("Earlier plans (2)").waitFor();
  assert.equal((await recordsOf("plan")).length, 3);
  await page.keyboard.press("Escape");

  await navigate("Health");
  await button("Gym").click();
  const row = page.getByRole("row", { name: /Bench press/ });
  await row.getByText(/60 kg/).waitFor();
  // One session, which has none before it to compare with.
  await row.getByText("1 session").waitFor();
  await row.getByText("Nothing to compare").waitFor();
  await navigate("Progress");
  assert.match(
    await page.locator("button.pg-row", { hasText: "Strength" }).innerText(),
    /60 kg/,
  );
  await button("Review").click();
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    button("Export week").click(),
  ]);
  const { metrics } = JSON.parse(await readFile(await file.path(), "utf8"));
  assert.equal(metrics.strength.value, 60);
  assert.equal(metrics.strength.rows.length, 1);
});

test("the form and Health compare with the same earlier session", async (t) => {
  const gym = session("gym", today);
  const past = session("past", on(-7));
  const before = planOf("before", past, "Gym", ["press"]);
  const old = planOf("old", gym, "Gym", ["press"], true);
  const { page, button, agenda, drawer, navigate } = await openApp(t, {
    items: [past, gym],
    records: [
      ...routine("routine", "press", "Bench press"),
      before,
      ...logsOf(before, on(-7), [{ sets: lifted(50) }]),
      old,
      ...logsOf(old, today, [{ sets: lifted(60) }]),
      planOf("now", gym, "Gym", ["press"]),
    ],
  });
  await agenda.getByRole("button", { name: /^Session gym/ }).click();
  // Next up has the same button, behind the drawer.
  await drawer.getByRole("button", { name: "Start routine" }).click();
  await drawer.getByText(/^Last time.*50 kg/).waitFor();
  await button("Fill from last time").click();
  const load = drawer.getByLabel(/^Set 1 load/i);
  assert.equal(await load.inputValue(), "50");
  await load.fill("65");
  await drawer.getByText(/Against last time: \+15 kg top load/).waitFor();
  await Promise.all([
    page.waitForResponse((r) => r.url().endsWith("/track") && r.ok()),
    button("Save and continue").click(),
  ]);
  await page.keyboard.press("Escape");
  await navigate("Health");
  await button("Gym").click();
  const row = page.getByRole("row", { name: /Bench press/ });
  await row.getByText(/\+15 kg top load/).waitFor();
  await row.getByText("2 sessions").waitFor();
});
