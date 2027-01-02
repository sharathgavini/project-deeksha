import assert from "node:assert/strict";
import { test } from "node:test";
import { openApp, on } from "../helpers/app.ts";

test("a saved Inbox idea can open each destination form before conversion", async (t) => {
  const { button, page, recordsOf, itemsOf } = await openApp(t, {});
  await button("Quick capture").click();
  await page.getByLabel("Quick capture", { exact: true }).fill("Queues");
  await button("Save to inbox").click();
  await button("Inbox 1").click();
  await page.getByText("Queues", { exact: true }).click();
  for (const [kind, field] of [
    ["job", "Role"],
    ["recipe", "Recipe name"],
    ["topic", "Term or topic"],
  ]) {
    await page.getByText("Convert capture").click();
    await button("Convert to " + kind).click();
    assert.equal(
      await page.getByLabel(field, { exact: true }).inputValue(),
      "Queues",
    );
    if (kind !== "topic") await button("Cancel").click();
  }
  await page.getByLabel("Subject", { exact: true }).fill("DSA");
  await button("Save").click();
  await button("Inbox").waitFor();
  assert.equal((await itemsOf()).length, 0);
  assert.equal((await recordsOf("topic"))[0].body.title, "Queues");
});

test("weekly copies stay independent when a pending week is bulk edited and undone", async (t) => {
  const { button, page, itemsOf, navigate } = await openApp(t, {});
  await button("+ New entry").click();
  await page.getByLabel("Title", { exact: true }).fill("Water garden");
  await page.getByLabel("Date", { exact: true }).fill(on(7));
  await page.getByLabel("Repeat").selectOption("Weekly");
  await page.getByLabel("Until").fill(on(21));
  await page.getByText(/^Adds 2 more, the last on/).waitFor();
  await button("Save").click();
  await button("+ New entry").waitFor();
  assert.equal((await itemsOf()).length, 3);
  await navigate("Planner");
  await button("Plan week").click();
  await page.getByText("Change several entries").click();
  await page.getByRole("checkbox", { name: /Water garden/ }).check();
  await page.getByLabel("Change").selectOption("Skip");
  page.once("dialog", (dialog) => dialog.accept());
  await button("Apply to selected (1)").click();
  await button("Undo week").waitFor();
  assert.equal(
    (await itemsOf()).filter((i) => i.status === "Skipped").length,
    1,
  );
  page.once("dialog", (dialog) => dialog.accept());
  await button("Undo week").click();
  await button("Undo week").waitFor({ state: "detached" });
  assert.equal(
    (await itemsOf()).filter((i) => i.status === "Pending").length,
    3,
  );
});
