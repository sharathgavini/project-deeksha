import assert from "node:assert/strict";
import { test } from "node:test";
import { on, openApp, today } from "../helpers/app.ts";
import { sampleChanges } from "../../scripts/sample.ts";
import { routine } from "../../web/features/planner/schedule.ts";

test("a preparation block keeps its interview when either moves", async (t) => {
  const { page, button, agenda, navigate, snapshot } = await openApp(t, {
    width: 375,
    records: sampleChanges(today),
  });
  const save = button("Save");
  const dayInput = page.getByLabel("Day", { exact: true });
  const referral = page.getByRole("button", { name: /Northstar, Referral/ });

  await navigate("Today");
  await dayInput.fill(on(1));
  const interview = agenda.getByRole("button", {
    name: /^System design · Northstar/,
  });
  await interview.click();
  const prep = page.getByRole("dialog", { name: "Interview" });
  await prep.getByText(/queue that handles duplicate/).waitFor();
  await prep.getByText(/14:30 IST · 60 min/).waitFor();
  await snapshot("prep");
  await page.keyboard.press("Escape");
  assert.equal(await agenda.getByText(/recalls? due/).count(), 0);
  // A linked preparation block keeps the interview, also once it moves.
  const reschedule = async (from: string, to: string) => {
    await navigate("Career");
    await referral.click();
    await button("Edit round: System design").click();
    await page.getByLabel("Date", { exact: true }).fill(to);
    await button("Save").click();
    await button("Edit round: System design").waitFor();
    await page.keyboard.press("Escape");
    await navigate("Today");
    await dayInput.fill(from);
    await agenda.getByText("Prepare design").waitFor();
    assert.equal(await interview.count(), from === to ? 1 : 0);
    await dayInput.fill(to);
    await interview.waitFor();
  };
  await button("+ New entry").click();
  await page.getByLabel("Title").fill("Prepare design");
  await page.getByLabel("Date", { exact: true }).fill(on(1));
  await save.click();
  await agenda.getByRole("button", { name: /^Prepare design/ }).click();
  const block = page.getByRole("dialog", { name: "Prepare design" });
  await block
    .getByLabel("Topic or interview")
    .selectOption("prep/northstar-design");
  await button("Link").click();
  await block.getByText(/queue that handles duplicate/).waitFor();
  await page.keyboard.press("Escape");
  await interview.waitFor();
  await reschedule(on(1), on(2));
  await reschedule(on(1), on(1));
  // A cancelled round leaves the agenda and offers no way to join.
  const outcome = async (value: string) => {
    await navigate("Career");
    await referral.click();
    await button("Edit round: System design").click();
    await page.getByLabel("Outcome").selectOption(value);
    await button("Save").click();
    await button("Edit round: System design").waitFor();
    await page.keyboard.press("Escape");
    await navigate("Today");
    await dayInput.fill(on(1));
  };
  const openBlock = agenda.getByRole("button", {
    name: /^Prepare design/,
  });
  const join = block.getByText("Join interview");
  await openBlock.click();
  await join.waitFor();
  await page.keyboard.press("Escape");
  await outcome("Cancelled");
  assert.equal(await interview.count(), 0);
  await openBlock.click();
  await block.getByText("Cancelled", { exact: true }).waitFor();
  assert.equal(await join.count(), 0);
  await page.keyboard.press("Escape");
  await outcome("Scheduled");
  await interview.waitFor();
});

test("recalls left and an impossible interview time are named", async (t) => {
  const { page, button, agenda, navigate, snapshot } = await openApp(t, {
    width: 375,
    records: sampleChanges(today),
    items: routine(today, "Normal"),
  });

  const dayInput = page.getByLabel("Day", { exact: true });

  const prep = page.getByRole("dialog", { name: "Interview" });
  // Outstanding recalls are part of finishing the day.
  await dayInput.fill(on());
  const nextUp = page.getByRole("region", { name: "Next action" });
  await page.route("**/read", async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    for (const i of body.data.items) if (i.date === on()) i.status = "Done";
    for (const r of body.records) {
      if (r.kind === "topic") r.body.learned = on(-1);
      if (r.kind === "log") r.archived = true;
      // Saved before clock changes were checked.
      if (r.id === "northstar-design")
        Object.assign(r.body, {
          day: "2026-03-08",
          time: "02:30",
          zone: "America/New_York",
        });
    }
    await route.fulfill({ response, json: body });
  });
  await page.reload();
  await nextUp.getByRole("button", { name: /recalls? due/ }).waitFor();
  await agenda.getByText(/complete · \d recalls? left/).waitFor();
  assert.equal(await page.getByText("Minimum plan complete").count(), 0);
  await snapshot("recalls-left");
  await nextUp.getByRole("button", { name: /recalls? due/ }).click();
  await page.getByRole("dialog", { name: "Recalls due" }).waitFor();
  await page.keyboard.press("Escape");
  await navigate("Career");
  await button("Check time: System design · Northstar").click();
  await page.getByText(/02:30 does not exist/).waitFor();
  assert.equal(await button("Calendar file").count(), 0);
  await snapshot("old-time");
  await button("Edit round: System design").click();
  await button("Cancel").click();
  await page.keyboard.press("Escape");
  await navigate("Today");
  await dayInput.fill("2026-03-08");
  await agenda
    .getByRole("button", { name: /^Check time: System design/ })
    .click();
  await prep.getByText(/02:30 does not exist/).waitFor();
  await page.keyboard.press("Escape");
});
