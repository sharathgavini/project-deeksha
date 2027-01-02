import assert from "node:assert/strict";
import { test } from "node:test";
import { on, openApp, today, unfold } from "../helpers/app.ts";
import { routine } from "../../web/features/planner/schedule.ts";
import { block } from "../fixtures/plan.ts";

test("a changed template applies once and keeps moved blocks", async (t) => {
  const { page, button, navigate, snapshot } = await openApp(t, {});
  const save = button("Save");
  await navigate("Planner");
  // The entries of a day follow its heading.
  const entry = (day: string, text: string) =>
    page
      .locator("section", { hasText: day })
      .locator(
        `xpath=.//h3[contains(., "${day}")]/following-sibling::article[contains(., "${text}")][preceding-sibling::h3[1][contains(., "${day}")]]`,
      );
  await button("Templates").click();
  await button("Edit template").click();
  const template = page.getByRole("dialog", { name: "Work template" });
  await template
    .getByLabel("Routine", { exact: true })
    .first()
    .fill("Morning ride");
  await button("Save template").click();
  await template.waitFor({ state: "hidden" });
  await page.reload();
  await navigate("Planner");
  await button("Templates").click();
  await page
    .getByRole("listitem")
    .filter({ hasText: "Morning ride" })
    .waitFor();
  const dayInput = page.getByLabel("Day", { exact: true });
  await dayInput.fill("2035-03-12");
  await button("Apply template").click();
  await page.getByText("Morning ride", { exact: true }).click();
  await button("Edit block").click();
  await page.getByLabel("Date", { exact: true }).fill("2035-03-13");
  await save.click();
  await button("Templates").click();
  await button("Apply template").waitFor();
  assert(await button("Apply template").isDisabled());
  await button("+ Office block").click();
  assert.equal(
    await page.getByLabel("From", { exact: true }).inputValue(),
    "10:30",
  );
  assert.equal(await page.getByLabel("Workout type").count(), 0);
  assert.equal(await page.locator(".startWith").count(), 0);
  await page.getByLabel("To", { exact: true }).fill("16:30");
  await save.click();
  await page.getByText("Office", { exact: true }).waitFor();
  await page.reload();
  await navigate("Planner");
  await dayInput.fill("2035-03-13");
  const ride = page.getByRole("article").filter({ hasText: "Morning ride" });
  await entry("13 Mar 2035", "Morning ride").waitFor();
  assert.equal(await ride.count(), 1);
  await dayInput.fill("2035-03-12");
  await page.setViewportSize({ width: 375, height: 900 });
  await snapshot("planner");
  await button("Templates").click();
  assert(await button("Apply template").isDisabled());
  await button("Edit template").click();
  await snapshot("template");
  await page.keyboard.press("Escape");
  await template.waitFor({ state: "hidden" });
  await dayInput.fill("2035-03-15");
  await page.getByLabel("Day type").selectOption("Minimum");
  await page.getByText("Saved", { exact: true }).waitFor();
  await dayInput.fill("2035-03-12");
  await page.getByLabel("Repeat for 7 days").check();
  await button("Apply template").click();
  await entry("15 Mar 2035", "Study · 20 min").waitFor();
  await entry("16 Mar 2035", "Study · 90 min").waitFor();
  assert(await button("Apply template").isDisabled());
});

test("a form keeps its draft when another device saves first", async (t) => {
  const { page, button, agenda, navigate, elsewhere } = await openApp(t, {
    items: routine(today, "Normal"),
  });
  const save = button("Save");
  const other = block("other", "From the phone", today, "05:30");
  const note = page.getByLabel("Notes");
  const conflict = page.getByRole("alert").getByText(/^Conflict/);
  const editGym = async () => {
    await agenda.getByRole("button", { name: /^Gym/ }).click();
    await button("Edit block").click();
    await unfold(page, "More options");
  };
  await editGym();
  await note.fill("Bring the belt");
  await elsewhere(() => ({ ...other, date: on() }));
  await save.click();
  await conflict.getByText(/Something else changed/).waitFor();
  assert.equal(await note.inputValue(), "Bring the belt");
  await save.click();
  await agenda.getByText("From the phone").waitFor();
  await editGym();
  assert.equal(await note.inputValue(), "Bring the belt");
  await note.fill("Bring the belt and straps");
  await elsewhere((items) => ({
    ...items.find((i) => i.title === "Gym with wife" && i.date === on()),
    note: "Changed on the phone",
  }));
  await save.click();
  await conflict.getByText(/also changed elsewhere/).waitFor();
  assert.equal(await note.inputValue(), "Bring the belt and straps");
  await save.click();
  await note.waitFor({ state: "detached" });
  // A record form in a drawer keeps its draft the same way.
  await navigate("Learn");
  await button("+ New topic").click();
  await page.getByRole("dialog").getByLabel("Subject").fill("System Design");
  const topicName = page.getByRole("dialog").getByLabel("Term or topic");
  await topicName.fill("Consistent hashing");
  await elsewhere(() => ({ ...other, date: on(), note: "Again" }));
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Save", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByText(/^Conflict/)
    .waitFor();
  assert.equal(await topicName.inputValue(), "Consistent hashing");
  await page.keyboard.press("Escape");
});
