import assert from "node:assert/strict";
import { test } from "node:test";
import { on, openApp, today } from "../helpers/app.ts";
import { sampleGif } from "../../scripts/sample.ts";
import { block } from "../fixtures/plan.ts";
import { set, stepLog, strengthSessions } from "../fixtures/strength.ts";

test("Anytime keeps Start routine on one line beside a long title", async (t) => {
  const { page, server, cookie, send } = await openApp(t, {
    width: 320,
    touch: true,
  });
  const file = await (await server.upload(sampleGif(), cookie)).json();
  const { items, records } = strengthSessions(today, file.id);
  const gym = {
    ...items[1],
    time: "",
    kind: "custom",
    title: "Gym with wife · Upper body",
  };
  await send("save", {
    rev: 0,
    data: { items: [items[0], gym], modes: {} },
    changes: records,
  });
  await page.reload();
  const region = page.getByRole("region", { name: "Next action" });
  const start = region.getByRole("button", { name: "Start routine" });
  await start.waitFor();
  const action = await start.boundingBox(),
    label = await region.getByText("Anytime").boundingBox();
  assert.ok(
    action &&
      label &&
      action.y >= label.y + label.height + 8 &&
      action.height === 44,
  );
  assert.ok(await region.evaluate((el) => el.scrollWidth <= el.clientWidth));
});

test("a session is run step by step and compared with the last one", async (t) => {
  const {
    server,
    cookie,
    page,
    send,
    itemsOf,
    recordsOf,
    snapshot,
    elsewhere,
    smallTargets,
  } = await openApp(t, { width: 375 });
  const file = await (await server.upload(sampleGif(), cookie)).json();
  const { items, records } = strengthSessions(today, file.id);
  await send("save", {
    rev: 0,
    data: { items, modes: {} },
    changes: records,
  });
  await page.reload();
  const other = block("other", "From the phone", today, "05:30");
  await page.setViewportSize({ width: 375, height: 800 });
  await page.reload();
  const stepLog = async (n: number) =>
    (await recordsOf("progress")).find((r) => r.id === "plan-now-" + n)?.body;
  const upcoming = page.getByRole("region", { name: "Next action" });
  const start = upcoming.getByRole("button", { name: "Start routine" });
  await start.waitFor();
  for (const width of [320, 375]) {
    await page.setViewportSize({ width, height: 800 });
    const action = await start.boundingBox(),
      clock = await upcoming.locator("time").boundingBox();
    assert.ok(
      action &&
        clock &&
        action.height >= 44 &&
        action.y >= clock.y + clock.height + 8 &&
        Math.abs(action.x + action.width - clock.x - clock.width) < 1,
    );
  }
  await start.click();
  const run = page.getByRole("dialog", { name: "Strength" });
  const next = run.getByRole("button", { name: "Save and continue" });
  await run.getByText("Step 1 of 3").waitFor();
  await run
    .getByText(/Last time.*Partly done · 2 × 8 reps at 40 kg, 6 reps/)
    .waitFor();
  // Nothing is filled in or saved until the person does it.
  assert.equal(await run.getByLabel("Set 1 Reps").inputValue(), "");
  assert.equal(await stepLog(1), undefined);
  await run.getByRole("button", { name: "Start rest" }).click();
  await run.getByRole("timer").waitFor();
  await run.getByRole("button", { name: "Stop rest" }).click();
  await run.getByRole("button", { name: "Fill from last time" }).click();
  for (const n of [1, 2, 3])
    await run.getByLabel(`Set ${n} Load (kg)`).fill("42.5");
  await run.getByText(/\+2.5 kg top load, same reps/).waitFor();
  // Backdated to before that session, there is nothing to compare or
  // fill. The typed sets stay, and today's date brings it back.
  const fill = run.getByRole("button", { name: "Fill from last time" });
  await run.getByLabel("Date", { exact: true }).fill(on(-2));
  await run.getByText("No earlier session of this exercise.").waitFor();
  assert.equal(await fill.count(), 0);
  assert.equal(await run.getByText(/^Against last time/).count(), 0);
  assert.equal(await run.getByLabel("Set 1 Load (kg)").inputValue(), "42.5");
  await run.getByLabel("Date", { exact: true }).fill(on());
  await fill.waitFor();
  await run.getByText(/\+2.5 kg top load, same reps/).waitFor();
  await run.getByLabel(/^Discomfort/).selectOption("2");
  assert.deepEqual(
    await smallTargets(
      "dialog[open] :is(button, input, select, summary), .switcher button",
    ),
    [],
  );
  await snapshot("run-375");
  // Another device saves meanwhile. The typed sets stay.
  await elsewhere(() => ({ ...other, date: on(), note: "Run" }));
  await next.click();
  await run.getByText(/^Conflict/).waitFor();
  assert.equal(await run.getByLabel("Set 3 Load (kg)").inputValue(), "42.5");
  await next.click();
  await run.getByText("Step 2 of 3").waitFor();
  const first = await stepLog(1);
  assert(first);
  assert.deepEqual(first.sets, [
    { ...set, load: 42.5 },
    { ...set, load: 42.5 },
    { ...set, reps: 6, load: 42.5 },
  ]);
  assert.equal(first.discomfort, 2);
  // The private demonstration plays, stops and starts again.
  const loop = run.locator(".runStage img");
  await loop.waitFor();
  assert.match((await loop.getAttribute("src"))!, new RegExp(file.id));
  await run.getByRole("button", { name: "Pause demonstration" }).click();
  await run.locator(".runStage canvas").waitFor();
  await run.getByRole("button", { name: "Replay demonstration" }).click();
  await loop.waitFor();
  // Leaving out reps keeps them unknown.
  await run.getByLabel("Set 1 Hold (s)").fill("20");
  await next.click();
  await run.getByText("Step 3 of 3").waitFor();
  assert.deepEqual((await stepLog(2))?.sets, [
    { reps: null, load: null, unit: "kg", seconds: 20 },
  ]);
  await run.getByText(/^No demonstration/).waitFor();
  await run.getByText(/Last time.*Partly done, no sets/).waitFor();
  await run.getByText("Slow and controlled.").waitFor();
  await run.getByRole("button", { name: "Skip step" }).click();
  await run.getByText("2 of 3 steps done, 1 skipped.").waitFor();
  const statusOf = async (id: string) =>
    (await itemsOf()).find((i) => i.id === id)?.status;
  assert.equal(await statusOf("now"), "Pending");
  await run.getByRole("button", { name: "Log symptom" }).click();
  await run.getByLabel("Body part").fill("Left knee");
  await run
    .getByRole("combobox", { name: "Symptom", exact: true })
    .selectOption("Pain");
  await run.getByRole("button", { name: "Save", exact: true }).click();
  await run.getByRole("button", { name: "Mark block done" }).click();
  await run.getByText("Left knee · Pain · not rated").waitFor();
  assert.equal(await statusOf("now"), "Done");
  await page.keyboard.press("Escape");
});

test("rides, sleep and goals keep their history in Health", async (t) => {
  const {
    server,
    cookie,
    page,
    agenda,
    send,
    button,
    navigate,

    snapshot,
    smallTargets,
  } = await openApp(t, { width: 375 });
  const stranger = await server.join("stranger");
  const file = await (await server.upload(sampleGif(), cookie)).json();
  const { items, records } = strengthSessions(today, file.id);
  const lifted = { ...set, load: 42.5 };
  await send("save", {
    rev: 0,
    data: {
      items: items.map((i) => (i.id === "now" ? { ...i, status: "Done" } : i)),
      modes: {},
    },
    changes: [
      ...records,
      stepLog("plan-now", "1", today, {
        state: "Done",
        sets: [lifted, lifted, { ...lifted, reps: 6 }],
        discomfort: 2,
      }),
      stepLog("plan-now", "2", today, {
        state: "Done",
        sets: [{ reps: null, load: null, unit: "kg", seconds: 20 }],
      }),
      stepLog("plan-now", "3", today, { state: "Skipped" }),
      {
        kind: "symptom",
        id: "knee",
        parent: null,
        archived: false,
        body: {
          day: today,
          time: "",
          area: "Left knee",
          type: "Pain",
          severity: null,
          when: "",
          entry: "",
          note: "",
        },
      },
    ],
  });
  await page.reload();
  // A ride target and what was ridden stay apart.
  await agenda.getByRole("button", { name: /^Evening ride/ }).click();
  const outing = page.getByRole("dialog", { name: "Evening ride" });
  const saveIn = outing.getByRole("button", {
    name: "Save",
    exact: true,
  });
  await outing.getByRole("button", { name: "Set target" }).click();
  await outing.getByLabel("Distance (km)").fill("25");
  await outing.getByLabel("Duration (minutes)").fill("60");
  await saveIn.click();
  await outing.getByText("Target: 25 km · 1 h").waitFor();
  await outing.getByText("Ridden: Not logged").waitFor();
  await outing.getByRole("button", { name: "Log ride" }).click();
  await outing.getByLabel("Distance (km)").fill("24.2");
  await outing.getByLabel("Average power (W)").fill("150");
  await saveIn.click();
  await outing.getByText("Against target: −0.8 km").waitFor();
  await snapshot("ride-375");
  await page.keyboard.press("Escape");
  await agenda.getByText(/Rode 24.2 km · 150 W/).waitFor();
  // Health keeps the history.
  await navigate("Health");
  const dialog = page.getByRole("dialog");
  const keep = dialog.getByRole("button", {
    name: "Save",
    exact: true,
  });
  await button("Rides").click();
  await page.getByRole("button", { name: "Log FTP" }).click();
  await dialog.getByLabel("FTP (W)").fill("200");
  await keep.click();
  await page.getByText("150 W · 75% of FTP").waitFor();
  await button("Sleep").click();
  const logSleep = page.getByRole("button", { name: "Log sleep" });
  await logSleep.click();
  await keep.click();
  await dialog.getByRole("alert").waitFor();
  await dialog.getByLabel("Hours asleep").fill("7");
  await dialog.getByLabel("Minutes", { exact: true }).fill("20");
  await keep.click();
  await page.getByText(/^Average 7 h 20 min over 1/).waitFor();
  await logSleep.click();
  await dialog.getByLabel("Hours asleep").fill("6");
  await keep.click();
  await dialog.getByText(/already logged/).waitFor();
  await page.keyboard.press("Escape");
  await button("Discard").click();
  await button("Overview").click();
  await page.getByRole("button", { name: "New goal" }).click();
  await dialog.getByLabel(/^Target/).fill("120");
  await keep.click();
  await page.getByText("Ride distance: 24.2 of 120 km a week").waitFor();
  // Two rides are logged, but this goal starts next week.
  await page.getByRole("button", { name: "New goal" }).click();
  await dialog
    .getByRole("combobox", { name: "Goal", exact: true })
    .selectOption("Rides");
  await dialog.getByLabel(/^Target/).fill("1");
  await dialog.getByLabel("From", { exact: true }).fill(on(7));
  await keep.click();
  const later = page.getByRole("button", { name: /^Rides: 1/ });
  await later.getByText(/^Starts/).waitFor();
  assert.equal(await later.getByText(/Reached/).count(), 0);
  const summary = page.getByRole("region", { name: "Summary" });
  await summary.getByText("Last 7 days · 1 partly").waitFor();
  await summary.getByText(/^\d of \d+$/).waitFor();
  // The distance stands alone, and the rest is a note.
  await summary.getByText("24.2 km", { exact: true }).waitFor();
  await page.reload();
  for (const width of [375, 1320]) {
    await page.setViewportSize({ width, height: 900 });
    await navigate("Health");
    for (const [tab, text] of [
      ["Overview", "Ride distance: 24.2 of 120 km a week"],
      ["Rides", "24.2 km"],
      ["Gym", "+2.5 kg top load, same reps"],
      ["Rehab", "Partly done, no sets recorded"],
      ["Rehab", "Left knee · Pain"],
      ["Sleep", "7 h 20 min"],
    ]) {
      await button(tab).click();
      await page.getByText(text, { exact: false }).first().waitFor();
      assert.deepEqual(
        await smallTargets(
          "dialog[open] :is(button, input, select, summary), .switcher button",
        ),
        [],
      );
      await snapshot("health-" + tab + "-" + width);
    }
  }
  // An archived record leaves the figures and can come back.
  await button("Sleep").click();
  await page.locator("tbody button").first().click();
  await dialog.getByRole("button", { name: "Archive sleep" }).click();
  await page.getByText("No nights recorded in the last 7 days.").waitFor();
  await page.getByText("Archived (1)").click();
  await page.getByRole("button", { name: /^Restore/ }).click();
  await page.getByText(/^Average 7 h 20 min/).waitFor();
  assert(
    !(await server.read(stranger)).records?.some((r) =>
      ["ride", "sleep", "symptom", "progress"].includes(r.kind),
    ),
  );
});
