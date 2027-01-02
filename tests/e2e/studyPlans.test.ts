// LEARN-01: the learning calendar and named study plans.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Rec } from "../../src/contracts/records.ts";
import { shift, shortDate, weekday } from "../../web/shared/dates.ts";
import { block } from "../fixtures/plan.ts";
import { on, openApp, today, unfold } from "../helpers/app.ts";

const topic = (id: string, title: string, learned = ""): Rec<"topic"> => ({
  ...{ kind: "topic", id, parent: null, archived: false },
  body: {
    ...{ subject: "Node.js", title, cue: "Cue for " + title, learned },
    ...{ minutes: 30, confidence: null, notebook: "", link: "" },
    mistakes: "",
  },
});
const topics = [
  topic("loop", "Event loop"),
  topic("files", "File descriptors"),
  topic("workers", "Worker threads"),
];
// The first of the next month, which is another week as well.
const nextMonth = shift(today.slice(0, 7) + "-01", 31).slice(0, 7) + "-01";

test("a study plan over three topics agrees in Learn, Today and Planner", async (t) => {
  const app = await openApp(t, { width: 375, touch: true, records: topics });
  const { page, drawer, button, navigate, agenda, snapshot } = app;
  const calendar = page.getByRole("region", { name: "Learning calendar" });
  const press = (name: string | RegExp) =>
    drawer.getByRole("button", { name, exact: true }).click();
  const closed = () => drawer.waitFor({ state: "hidden" });
  await navigate("Learn");
  await button("+ New study plan").click();
  await drawer.getByLabel("Name of the plan").fill("Node.js fundamentals");
  const days = [today, on(1), on(7)];
  for (const [i, { body }] of topics.entries()) {
    if (i) await press("+ Session");
    const row = drawer.getByRole("group", { name: "Session " + (i + 1) });
    await row.getByLabel("Topic").selectOption(body.title);
    assert.equal(await row.getByLabel("Planned minutes").inputValue(), "30");
    await row.getByLabel("Date").fill(days[i]);
    if (!i) {
      await row.getByLabel("Objective").fill("Explain each phase");
      await row.getByLabel("Start").fill("17:30");
      await row.getByLabel(/^Questions/).fill("Order timers and promises");
    }
  }
  await snapshot("plan-form-375");
  assert.deepEqual(
    await app.smallTargets(".drawer :is(button, input, select)"),
    [],
  );
  await press("Save");
  await closed();
  await calendar.getByText("30 min planned · 1 session").first().waitFor();
  await snapshot("learn-week-375");
  const items = await app.itemsOf();
  assert.deepEqual(
    items.map((i) => [i.title, i.date, i.kind, i.timing?.minutes]),
    [
      ["Study: Event loop", days[0], "block", 30],
      ["Study: File descriptors", days[1], undefined, 30],
      ["Study: Worker threads", days[2], undefined, 30],
    ],
  );

  // The same block in Today, with its objective, material and recall. The
  // calendar has a Today of its own.
  await page
    .locator(".mobile")
    .getByRole("button", { name: "Today", exact: true })
    .click();
  await agenda.getByRole("button", { name: /^Study: Event loop/ }).click();
  await drawer.getByText("Explain each phase").waitFor();
  await drawer.getByText("Order timers and promises").waitFor();
  await drawer.getByText("Node.js fundamentals").waitFor();
  await button("Start recall: Event loop").waitFor();
  assert.equal(await drawer.getByText(/Log symptom|Log ride/).count(), 0);
  await press("Mark block done");
  await press("Mark block pending");
  await press("Mark block done");
  await drawer.getByText("Mark block pending").waitFor();
  await page.keyboard.press("Escape");
  // Finishing a block is no recall and starts no reviews.
  assert.equal((await app.recordsOf("log")).length, 0);
  assert((await app.recordsOf("topic")).every((r) => !r.body.learned));

  // One moves over the end of the month, from Learn.
  await navigate("Learn");
  await calendar
    .getByRole("button", { name: /Study: Event loop.*Completed/ })
    .waitFor();
  await calendar.getByRole("button", { name: /File descriptors/ }).click();
  await press("Edit session");
  await drawer.getByLabel("Date").fill(nextMonth);
  await snapshot("session-form-375");
  await press("Save");
  await press("Close details");
  await closed();
  await button("Month").click();
  await button("Next month").click();
  await calendar
    .getByRole("region", { name: "Chosen day" })
    .getByRole("button", { name: /File descriptors.*Planned/ })
    .waitFor();
  await snapshot("learn-month-375");
  assert.deepEqual(await app.smallTargets(".month button"), []);
  await calendar.getByRole("button", { name: "Today", exact: true }).click();

  // Another one loses its day, and neither its topic nor its plan.
  await button("Week").click();
  await button("Next week").click();
  await calendar.getByRole("button", { name: /Worker threads/ }).click();
  await unfold(page, "More actions");
  await press("Unschedule");
  await press("Close details");
  const waiting = page.getByRole("region", { name: "Unscheduled sessions" });
  await waiting.getByRole("button", { name: /Worker threads/ }).waitFor();
  await page.reload();
  await navigate("Learn");
  await waiting.getByRole("button", { name: /Worker threads/ }).waitFor();
  await navigate("Planner");
  await page
    .getByText(/^Unscheduled/)
    .first()
    .waitFor();

  // Archiving takes out what is open. Restoring brings back just that.
  const states = async () =>
    (await app.itemsOf()).map((i) => [i.title, i.date, i.status, i.removed]);
  const before = await states();
  await navigate("Learn");
  await page.getByRole("button", { name: /^Node.js fundamentals/ }).click();
  await drawer.getByText("1 of 3 completed").waitFor();
  await snapshot("plan-375");
  await press("Archive plan");
  await drawer.getByText("Restore plan").waitFor();
  await press("Close details");
  assert.equal(await waiting.count(), 0);
  assert.deepEqual(
    (await states()).filter((s) => !s[3]).map((s) => s[0]),
    ["Study: Event loop"],
  );
  await page.reload();
  await navigate("Learn");
  await page.getByText("Archived plans (1)").click();
  await page.getByRole("button", { name: /^Node.js fundamentals/ }).click();
  await press("Restore plan");
  await drawer.getByText("1 of 3 completed").waitFor();
  assert.deepEqual(await states(), before);

  // Order, a new session and one taken out, in one save.
  await press("Edit plan");
  await press("Move up: Session 3");
  await press("Remove: Session 3");
  await press("+ Session");
  const third = drawer.getByRole("group", { name: "Session 3" });
  await third.getByLabel("Topic").selectOption("Event loop");
  await press("Save");
  await drawer.getByText("Removed sessions (1)").waitFor();
  const [plan] = await app.recordsOf("studyPlan");
  const titles = new Map((await app.itemsOf()).map((i) => [i.id, i.title]));
  assert.deepEqual(
    plan.body.sessions.map((id) => titles.get(id)),
    [
      "Study: Event loop",
      "Study: Worker threads",
      "Study: Event loop",
      "Study: File descriptors",
    ],
  );
  // One topic has two sessions, and no link was made twice.
  const links = (await app.recordsOf("study")).filter((r) => !r.archived);
  assert.equal(new Set(links.map((r) => r.body.entry)).size, links.length);
  assert.equal(links.length, 4);
});

test("reviews show on their days, and only due ones can be answered", async (t) => {
  const app = await openApp(t, {
    width: 375,
    records: [
      topic("due", "Closures", on(-1)),
      topic("late", "Streams", on(-5)),
      ...topics,
      topics[0],
    ].filter((r, i, all) => all.indexOf(r) === i),
    items: [
      block("study", "Study", today, "17:30", { area: "Learn" }),
      block("revise", "Revision", today, "21:00", { area: "Learn" }),
    ],
  });
  const { page, drawer, button, navigate, snapshot } = app;
  await navigate("Learn");
  const calendar = page.getByRole("region", { name: "Learning calendar" });
  const overdue = page.getByRole("region", { name: "Overdue" });
  await overdue
    .getByRole("button", { name: /Cue for Streams.*Overdue/ })
    .waitFor();
  await calendar
    .getByRole("button", { name: /Cue for Closures.*Due/ })
    .waitFor();
  await snapshot("learn-reviews-375");

  // Day 3 has not come yet: it opens the topic, not the recall.
  const planned = calendar
    .getByRole("button", { name: /Cue for Closures.*Planned/ })
    .first();
  await planned.click();
  await page.getByRole("dialog", { name: "Closures" }).waitFor();
  await page.keyboard.press("Escape");

  // Filters leave just their part.
  await unfold(page, "Filter");
  const show = page.getByLabel("Show");
  await show.selectOption("Study");
  await calendar
    .getByRole("button", { name: /^Cue for/ })
    .first()
    .waitFor({
      state: "hidden",
    });
  await calendar.getByRole("button", { name: /17:30\s*Study/ }).waitFor();
  assert.equal(
    await calendar.getByRole("button", { name: /Revision/ }).count(),
    0,
  );
  await show.selectOption("Recall");
  await calendar.getByRole("button", { name: /Revision/ }).waitFor();
  await show.selectOption("Study and recall");
  await page.getByLabel("Topic or cue").fill("Streams");
  await calendar
    .getByRole("button", { name: /Closures/ })
    .first()
    .waitFor({ state: "hidden" });
  await page.getByLabel("Topic or cue").fill("");

  // A miss comes back tomorrow, once, and is in the history of today.
  await calendar.getByRole("button", { name: /Closures.*Due/ }).click();
  await button("Show answer").click();
  await button("Missed, retry tomorrow").click();
  await drawer.getByText("Missed · Cue to term").waitFor();
  await page.keyboard.press("Escape");
  const tomorrow = calendar.getByRole("region", { name: weekday(on(1)) });
  if (weekday(today) === "Sunday") await button("Next week").click();
  await tomorrow
    .getByRole("button", { name: /Cue for Closures.*Planned/ })
    .waitFor();
  assert.equal((await app.recordsOf("log")).length, 1);
  await page.reload();
  await navigate("Learn");
  await calendar
    .getByRole("button", { name: /Closures.*Missed · Completed/ })
    .waitFor();

  // Moving a study block changes no review.
  const days = async () =>
    calendar.getByRole("button", { name: /^Recall/ }).allInnerTexts();
  const before = await days();
  await calendar.getByRole("button", { name: /17:30\s*Study/ }).click();
  await button("Edit session").click();
  await drawer.getByLabel("Topic").selectOption("Closures");
  await drawer.getByLabel("Start").fill("18:00");
  await button("Save").click();
  await button("Close details").click();
  await calendar.getByRole("button", { name: /18:00\s*Study/ }).waitFor();
  assert.deepEqual(await days(), before);
  assert.equal((await app.recordsOf("log")).length, 1);
});

test("the calendar works on a computer, by keyboard and for one person alone", async (t) => {
  const mine = await openApp(t, {
    records: [
      ...topics,
      {
        ...{ kind: "studyPlan", id: "plan", parent: null, archived: false },
        body: { title: "Private plan", sessions: [], away: [] },
      },
    ],
  });
  const { page, button, navigate, snapshot } = mine;
  await navigate("Learn");
  await button("Month").focus();
  await page.keyboard.press("Enter");
  const day = page.getByRole("button", {
    name: new RegExp("^" + shortDate(on(1)) + ", nothing planned"),
  });
  await day.focus();
  await page.keyboard.press("Space");
  assert.equal(await day.getAttribute("aria-pressed"), "true");
  await button("+ New session").click();
  await page
    .getByRole("combobox", { name: "Topic" })
    .selectOption("Event loop");
  await page
    .getByRole("combobox", { name: "Study plan" })
    .selectOption("Private plan");
  await button("Save").click();
  await page
    .getByRole("button", { name: shortDate(today) + ", 1 planned" })
    .waitFor();
  await snapshot("learn-month-1320");
  await button("Week").click();
  await snapshot("learn-week-1320");
  await page.getByRole("button", { name: /^Private plan/ }).click();
  await page.getByRole("dialog").getByText("0 of 1 completed").waitFor();
  const theirs = await openApp(t, { width: 375 });
  const all = JSON.stringify(await theirs.read());
  assert(!/Private plan|Event loop/.test(all));
});
