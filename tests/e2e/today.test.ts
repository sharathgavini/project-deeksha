import assert from "node:assert/strict";
import { test } from "node:test";
import { sampleChanges } from "../../scripts/sample.ts";
import { openApp, today } from "../helpers/app.ts";
import { password } from "../helpers/server.ts";

test("signing in, and the theme that stays after a reload", async (t) => {
  const { page, name, snapshot } = await openApp(t, {
    width: 375,
    signedOut: true,
    records: sampleChanges(today),
  });

  assert.equal(await page.title(), "Deeksha");
  await page.getByLabel("Username").fill(name);
  await page.getByLabel(/Password/).fill(password);
  await page.getByText("Sign in").click();
  // Nothing planned, but the recall sent earlier is still due.
  await page
    .getByRole("region", { name: "Next action" })
    .getByRole("button", { name: /recalls? due/ })
    .waitFor();
  assert.equal(await page.getByText("No entries for this day.").count(), 0);
  const theme = () =>
    page.evaluate(() => getComputedStyle(document.documentElement).colorScheme);
  assert.equal(await theme(), "dark");
  await page.getByRole("button", { name: "Use light mode" }).click();
  await page.reload();
  await page.getByRole("button", { name: "Use dark mode" }).waitFor();
  assert.equal(await theme(), "light");
  await page.getByRole("button", { name: "Use dark mode" }).click();
  assert.equal(await theme(), "dark");
  await snapshot("empty");
  await page.getByRole("button", { name: "More" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Inbox", exact: true })
    .waitFor();
  await page.keyboard.press("Escape");
});

test("a workday keeps its mode and an edit survives a failed save", async (t) => {
  const { page, agenda, snapshot } = await openApp(t, { width: 375 });

  await page.getByText("+ Add workday").click();
  await agenda.getByText("Study · 90 min", { exact: true }).waitFor();
  const next = page.getByRole("region", { name: "Next action" });
  // At ten, the ride of 05:30 has passed and the gym of 09:00 is still on.
  await next.getByText("09:00").waitFor();
  await next.getByText("Gym with wife").waitFor();
  await agenda.getByLabel("Toggle Gym with wife").click();
  await next.getByText("17:30").waitFor();
  await page.getByRole("button", { name: "Capture", exact: true }).click();
  await page.getByRole("textbox", { name: "Quick capture" }).waitFor();
  await page.keyboard.press("Escape");
  await page.getByLabel("Day type").selectOption("Minimum");
  await agenda.getByText("Study · 20 min", { exact: true }).waitFor();
  await agenda.getByText("Family time").click();
  await page.getByRole("button", { name: "Edit block" }).click();
  const title = "Late meeting " + "A".repeat(70);
  await page.getByLabel("Title", { exact: true }).fill(title);
  await page.getByLabel("From", { exact: true }).fill("23:45");
  await page.route("**/save", (route) => route.fulfill({ status: 503 }), {
    times: 1,
  });
  const save = page.getByRole("button", { name: "Save", exact: true });
  await save.click();
  await page
    .getByRole("alert")
    .getByText(/Save failed/)
    .waitFor();
  await snapshot("save-error");
  const errorBox = await page.getByRole("alert").boundingBox();
  const titleLabel = await page
    .getByText("Title", { exact: true })
    .boundingBox();
  assert(
    errorBox && titleLabel && errorBox.y + errorBox.height <= titleLabel.y,
  );
  await save.click();
  await agenda.getByText(title).waitFor();
  await page.reload();
  await agenda.getByText("Study · 20 min", { exact: true }).waitFor();
  await agenda.locator("article").last().getByText(title).waitFor();
  await page.evaluate(() => document.querySelector("main")!.scrollTo(0, 0));
  await snapshot("mobile");
  assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
  await page.setViewportSize({ width: 1320, height: 900 });
  await snapshot("desktop");
  await page.getByRole("button", { name: "Use light mode" }).click();
  await snapshot("light");
  await page.getByRole("button", { name: "Use dark mode" }).click();
});

test("a capture survives a conflict and lands in the Inbox", async (t) => {
  const { page } = await openApp(t, {});

  await page.getByRole("button", { name: "Quick capture" }).click();
  await page.getByRole("textbox", { name: "Quick capture" }).fill("Film idea");
  // The route stays on. Taken off after one answer, it can swallow the read that
  // the app sends at that moment.
  let refused = false;
  await page.route("**/save", (route) => {
    if (refused) return route.continue();
    refused = true;
    return route.fulfill({ status: 409 });
  });
  await page.getByRole("button", { name: "Save to inbox" }).click();
  await page
    .getByRole("alert")
    .getByText(/Conflict/)
    .waitFor();
  await page.getByRole("button", { name: "Save to inbox" }).click();
  await page.getByRole("button", { name: "Inbox 1" }).click();
  await page.getByText("Film idea").waitFor();
});
