import assert from "node:assert/strict";
import { test } from "node:test";
import { sampleContent } from "../../scripts/sampleContent.ts";
import { on, openApp, today, unfold } from "../helpers/app.ts";
import { hold } from "../helpers/household.ts";

test("Create entries has a named way back to the calendar", async (t) => {
  const { button, navigate, page } = await openApp(t);
  await navigate("Create");
  await button("Create entries").click();
  await button("Content calendar").click();
  await page.getByLabel("New idea").waitFor();
});

test("an earlier idea's save keeps the next draft", async (t) => {
  const app = await openApp(t);
  const { button, navigate, page } = app;
  await navigate("Create");
  const title = page.getByLabel("New idea");
  const first = await hold(app, "track");
  await title.fill("First idea");
  await button("Save idea").click();
  await first.held;
  await title.fill("Second idea");
  await first.release();
  await page.getByRole("button", { name: /^First idea/ }).waitFor();
  assert.equal(await title.inputValue(), "Second idea");
});

test("a late Add to today keeps an unrelated content draft", async (t) => {
  const app = await openApp(t, {
    width: 390,
    records: sampleContent(on),
    items: [
      {
        id: "task",
        title: "Undated",
        note: "",
        date: "",
        time: "",
        area: "Planner",
        status: "Pending",
      },
    ],
  });
  const { button, navigate, agenda, drawer, page } = app;
  await navigate("Planner");
  await page
    .locator("details")
    .filter({ hasText: "Unscheduled" })
    .locator("summary")
    .click();
  const move = await hold(app, "save");
  await button("Add to today: Undated").click();
  await move.held;
  await agenda.getByRole("button", { name: /^Scripting · .*bread/ }).click();
  await button("Edit content").click();
  const title = drawer.getByLabel("Title");
  await title.fill("Unsaved");
  await move.release();
  await page.getByText("Undated is on today.").waitFor();
  assert(await drawer.isVisible());
  assert.equal(await title.inputValue(), "Unsaved");
});

for (const width of [390, 1320])
  test(`an idea becomes shoots, edits and two posts at ${width} pixels`, async (t) => {
    const app = await openApp(t, { width });
    const { page, drawer, button, navigate, snapshot, recordsOf } = app;
    const calendar = page.getByRole("region", { name: "Content calendar" });
    const dayOf = (name: string) =>
      calendar.getByRole("region", { name, exact: true });
    const save = async () => {
      await button("Save").click();
      await button("Edit content").waitFor();
    };
    const shut = async () => {
      await page.keyboard.press("Escape");
      await drawer.waitFor({ state: "hidden" });
    };
    await navigate("Create");
    // A title is enough, and it has no day.
    await page.getByLabel("New idea").fill("Lake at dawn");
    await button("Save idea").click();
    const undated = page.getByRole("region", { name: "Without a day" });
    await undated.getByRole("button", { name: /^Lake at dawn/ }).click();

    await button("Edit content").click();
    assert.equal(await drawer.getByLabel("Title").inputValue(), "Lake at dawn");
    await drawer.getByLabel("Script").fill("Wind, then a bell.");
    await drawer.getByLabel(/^Shot list/).fill("Wide\nHands");
    await drawer.getByLabel("Caption").fill("First light");
    await save();
    const plan = async (work: string, day: number, time = "") => {
      await button("+ Plan session").click();
      await drawer.getByLabel("Work").selectOption(work);
      await drawer.getByLabel("Day").fill(on(day));
      await drawer.getByLabel("Time (optional)").fill(time);
      await save();
    };
    // Today is a Wednesday.
    await plan("Scripting", 0, "11:00");
    await plan("Shoot", 1, "05:45");
    await plan("Shoot", 2);
    await plan("Edit", 3);
    for (const [platform, day] of [
      ["YouTube", -1],
      ["Instagram", 4],
    ] as const) {
      await button("+ Plan post").click();
      await drawer.getByLabel("Platform").fill(platform);
      await drawer.getByLabel("Planned day (optional)").fill(on(day));
      await save();
    }
    await snapshot("create-item-" + width);
    await shut();
    await snapshot("create-week-" + width);

    // The script, and the shots, from the calendar.
    await dayOf("Wednesday")
      .getByRole("button", { name: /Scripting/ })
      .click();
    await drawer.getByText("Wind, then a bell.").waitFor();
    await button("Mark done").click();
    await button("Mark not done").waitFor();
    await shut();
    await dayOf("Thursday").getByRole("button", { name: /Shoot/ }).click();
    await drawer.getByLabel("Wide").click();
    await drawer.getByText("Shot list · 1 of 2").waitFor();
    await snapshot("create-shoot-" + width);
    // One shoot to the next week. The other one stays.
    await button("Edit or move").click();
    await drawer.getByLabel("Day").fill(on(7));
    await button("Save").click();
    await button("Mark done").waitFor();
    await shut();
    assert.equal(
      await dayOf("Thursday").getByRole("button", { name: /Shoot/ }).count(),
      0,
    );
    await dayOf("Friday").getByRole("button", { name: /Shoot/ }).waitFor();
    await button("Next week").click();
    await dayOf("Wednesday").getByRole("button", { name: /Shoot/ }).waitFor();

    // Late, until someone says that it was published.
    const overdue = page.getByRole("region", { name: "Overdue posts" });
    await overdue.getByRole("button").click();
    await drawer.getByText("First light").waitFor();
    await button("Mark published").click();
    await drawer.getByLabel("Views").fill("0");
    await drawer.getByLabel("Lessons").fill("Shoot earlier");
    await drawer.getByLabel("Post link").fill("https://video.example/1");
    await button("Save").click();
    await drawer.getByText("Published 18 Mar").waitFor();
    // A correction.
    await button("Edit").click();
    await drawer.getByLabel(/^Published on/).fill("");
    await button("Save").click();
    await drawer.getByText("Overdue").waitFor();
    await button("Mark published").click();
    await button("Save").click();
    await drawer.getByText("Published 18 Mar").waitFor();
    await shut();
    await overdue.waitFor({ state: "hidden" });
    const youtube = (await recordsOf("post")).find(
      (p) => p.body.platform === "YouTube",
    );
    assert.equal(youtube?.body.views, 0);
    assert.equal(youtube?.body.lessons, "Shoot earlier");
    assert.equal(youtube?.body.day, on(-1));
    assert.equal(youtube?.body.published, today);
    // Neither days nor posts change the stage.
    assert.equal((await recordsOf("content"))[0].body.stage, "Idea");

    await page.reload();
    await navigate("Create");
    await button("Month").click();
    await button(/^18 Mar, 1 planned/).click();
    await calendar.getByRole("button", { name: /Scripting · Done/ }).waitFor();
    await button("Next month").click();
    await page.getByRole("heading", { name: "April 2026" }).waitFor();
  });

test("content is found, filtered, taken apart, archived and restored", async (t) => {
  const { page, drawer, button, navigate, snapshot, recordsOf, smallTargets } =
    await openApp(t, { width: 375, records: sampleContent(on) });
  await navigate("Create");
  const planned = page.getByRole("region", { name: "Planned", exact: true });
  const overdue = page.getByRole("region", { name: "Overdue posts" });
  await overdue.waitFor();
  assert.equal(await overdue.getByRole("button").count(), 2);
  assert.deepEqual(await smallTargets(".create button, .create select"), []);
  await button("Month").click();
  await snapshot("create-month-375");
  assert.deepEqual(await smallTargets(".month button"), []);

  await page.getByLabel("Search content").fill("bicycle");
  assert.equal(await planned.getByRole("button").count(), 1);
  await page.getByLabel("Search content").fill("");
  await unfold(page, "Filter");
  await page.getByLabel("Stage").selectOption("Scheduled");
  assert.equal(await planned.getByRole("button").count(), 2);
  await page.getByLabel("Platform").selectOption("LinkedIn");
  assert.equal(await planned.getByRole("button").count(), 1);
  await page.getByLabel("Stage").selectOption("");
  await page.getByLabel("Platform").selectOption("");

  await planned.getByRole("button", { name: /sunrise by the lake/ }).click();
  await drawer.getByLabel("Stage").selectOption("Filming");
  const sessions = drawer.getByRole("region", { name: "Sessions" });
  await sessions.getByRole("button", { name: /^Remove: Edit/ }).click();
  await sessions.getByText("Archived (1)").click();
  await sessions.getByRole("button", { name: /^Restore Edit/ }).click();
  await sessions.getByRole("button", { name: /^Remove: Edit/ }).waitFor();
  await button("Archive content").click();
  await button("Restore content").waitFor();
  await page.keyboard.press("Escape");
  const lake = page.getByRole("button", { name: /sunrise by the lake/ });
  assert.equal(await lake.count(), 0);
  await page.reload();
  await navigate("Create");
  await unfold(page, "Filter");
  await page.getByLabel("Stage").selectOption("Archived");
  await lake.click();
  await button("Restore content").click();
  await button("Archive content").waitFor();
  const saved = (await recordsOf("content")).find((c) =>
    c.body.title.includes("lake"),
  );
  assert.equal(saved?.body.stage, "Filming");
  assert.equal(saved?.body.shots.filter((s) => s.done).length, 1);
});

test("work of the day shows in Today, and can come to it", async (t) => {
  const { page, agenda, drawer, button, navigate, recordsOf } = await openApp(
    t,
    { width: 390, records: sampleContent(on) },
  );
  await agenda.getByRole("button", { name: /^Scripting · .*bread/ }).click();
  await drawer.getByText(/this dough takes two minutes/).waitFor();
  await button("Mark done").click();
  await button("Mark not done").waitFor();
  await page.keyboard.press("Escape");
  await navigate("Planner");
  await page
    .getByRole("button", { name: /^Edit · .*chair was mended/ })
    .first()
    .click();
  await button("Add to today").click();
  await button("Add to today").waitFor({ state: "hidden" });
  await page.keyboard.press("Escape");
  await navigate("Today");
  await agenda.getByRole("button", { name: /^Edit · .*chair/ }).waitFor();
  assert.equal(
    await agenda.getByRole("button", { name: /^Scripting/ }).count(),
    0,
  );
  const edits = (await recordsOf("session")).filter(
    (s) => s.parent === "fill-content-7" && s.body.type === "Edit",
  );
  // The other one stayed on its day.
  assert.deepEqual(edits.map((s) => s.body.day).sort(), [today, on(3)]);
});
