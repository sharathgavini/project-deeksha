// The server saves and the connection breaks before the page hears of it. The
// page asks to save again, and that has to write the same row, not a second one.
import assert from "node:assert/strict";
import { test } from "node:test";
import { sampleChanges } from "../../scripts/sample.ts";
import { openApp, today, type App } from "../helpers/app.ts";

const loseFirstAnswer = async (page: App["page"], path: string) => {
  let first = true;
  await page.route("**/" + path, async (route) => {
    if (!first) return route.continue();
    first = false;
    await route.fetch();
    await route.abort("connectionreset");
  });
};

test("a changed idea after a lost answer keeps both titles", async (t) => {
  const { page, button, navigate, recordsOf } = await openApp(t);
  await navigate("Create");
  const title = page.getByLabel("New idea");
  const save = button("Save idea");
  await loseFirstAnswer(page, "track");
  await title.fill("First idea");
  await save.click();
  await page
    .getByText(/^Save failed/)
    .first()
    .waitFor();
  await title.fill("Another idea");
  await save.click();
  await page.getByRole("button", { name: /^First idea/ }).waitFor();
  await save.click();
  await page.getByRole("button", { name: /^Another idea/ }).waitFor();
  assert.deepEqual(
    (await recordsOf("content")).map((r) => r.body.title).sort(),
    ["Another idea", "First idea"],
  );
});

test("a stalled save releases the form without retrying or losing the draft", async (t) => {
  const { page, drawer, button, navigate, recordsOf } = await openApp(t);
  await navigate("Health");
  await button("Food").click();
  await button("+ Log drink").click();
  const volume = drawer.getByLabel("Volume (ml)");
  const save = drawer.getByRole("button", { name: "Save", exact: true });
  await volume.fill("500");
  // Shorten the browser deadline only for the first submit.
  await page.evaluate(() => {
    const timeout = AbortSignal.timeout.bind(AbortSignal);
    AbortSignal.timeout = (ms) => {
      AbortSignal.timeout = timeout;
      return timeout(Math.min(ms, 750));
    };
  });
  let attempts = 0;
  await page.route("**/track", async (route) => {
    if (++attempts > 1) return route.continue();
    await route.fetch(); // committed, but never return the response
  });
  await save.click();
  await drawer.getByText(/may have saved/i).waitFor({ timeout: 3500 });
  assert.equal(await volume.inputValue(), "500");
  assert.equal(attempts, 1);
  assert.equal((await recordsOf("drink")).length, 1);
  await save.click();
  await drawer.getByText(/^Conflict/).waitFor();
  await save.click();
  await drawer.waitFor({ state: "hidden" });
  assert.equal((await recordsOf("drink")).length, 1);
});

test("a drink whose answer was lost is counted once after saving again", async (t) => {
  const { page, drawer, button, navigate, recordsOf } = await openApp(t, {
    width: 375,
  });
  const save = drawer.getByRole("button", { name: "Save", exact: true });
  const log = async (volume: string) => {
    await button("+ Log drink").click();
    await drawer.getByLabel("Volume (ml)").fill(volume);
    await save.click();
  };
  const volumes = async () => (await recordsOf("drink")).map((r) => r.body.ml);
  await navigate("Health");
  await button("Food").click();
  await loseFirstAnswer(page, "track");
  await log("500");
  await drawer.getByText(/^Save failed/).waitFor();
  assert.deepEqual(await volumes(), [500]);
  // What was corrected since is what counts.
  await drawer.getByLabel("Volume (ml)").fill("450");
  await save.click();
  await drawer.getByText(/^Conflict/).waitFor();
  await save.click();
  await drawer.waitFor({ state: "hidden" });
  assert.deepEqual(await volumes(), [450]);
  // The next one is another drink, also when it is the same.
  await log("450");
  await drawer.waitFor({ state: "hidden" });
  assert.deepEqual(await volumes(), [450, 450]);
});

test("a recall and a capture whose answers were lost are saved once", async (t) => {
  const { page, button, navigate, recordsOf, itemsOf } = await openApp(t, {
    records: sampleChanges(today),
  });
  const recalls = async () =>
    (await recordsOf("log")).filter((r) => r.body.type === "Recall").length;
  const before = await recalls();
  await navigate("Learn");
  await button("What lets a server recognise a repeated request?").click();
  await button("Show answer").click();
  await loseFirstAnswer(page, "track");
  await button("Got it").click();
  await page
    .getByText(/^Save failed/)
    .first()
    .waitFor();
  await button("Got it").click();
  await page
    .getByText(/^Conflict/)
    .first()
    .waitFor();
  await button("Got it").click();
  await button("Start recall").waitFor();
  assert.equal(await recalls(), before + 1);
  await page.keyboard.press("Escape");

  const text = page.getByRole("textbox", { name: "Quick capture" });
  const send = page
    .locator("form")
    .filter({ has: text })
    .getByRole("button", { name: "Save to inbox" });
  const film = async () =>
    (await itemsOf()).filter((i) => i.title === "Film idea").length;
  await button("Quick capture").click();
  await text.fill("Film idea");
  await loseFirstAnswer(page, "save");
  await send.click();
  await page
    .getByText(/^Save failed/)
    .first()
    .waitFor();
  await send.click();
  await page
    .getByText(/^Conflict/)
    .first()
    .waitFor();
  await send.click();
  await text.waitFor({ state: "hidden" });
  assert.equal(await film(), 1);
  // The same words another time are another capture.
  await button("Quick capture").click();
  await text.fill("Film idea");
  await send.click();
  await text.waitFor({ state: "hidden" });
  assert.equal(await film(), 2);
});

test("a new idea never replaces one whose answer was lost", async (t) => {
  const { page, agenda, button, itemsOf } = await openApp(t, {
    items: [
      {
        ...{ id: "a", title: "Pay rent", area: "Life", date: today },
        ...{ time: "", note: "", status: "Pending" },
      },
    ],
  });
  const text = page.getByRole("textbox", { name: "Quick capture" });
  const send = page
    .locator("form")
    .filter({ has: text })
    .getByRole("button", { name: "Save to inbox" });
  await button("Quick capture").click();
  await text.fill("Film idea");
  await loseFirstAnswer(page, "save");
  await send.click();
  await page.getByText(/^Save failed/).waitFor();
  await button("Close").click();
  // A tick is refused and tried again, and that brings the saved idea to the page.
  await agenda.getByLabel("Toggle Pay rent").click();
  await page.getByText("Saved", { exact: true }).waitFor();
  await button("Quick capture").click();
  await text.fill("Call the bank");
  await send.click();
  await text.waitFor({ state: "hidden" });
  const inbox = async () =>
    (await itemsOf()).filter((i) => i.area === "Inbox").map((i) => i.title);
  assert.deepEqual((await inbox()).sort(), ["Call the bank", "Film idea"]);
});

test("a late answer leaves the form that was opened after it", async (t) => {
  const { page, drawer, button, navigate, recordsOf } = await openApp(t);
  await navigate("Health");
  await button("Food").click();
  let answer = () => {};
  const held = new Promise<void>((done) => (answer = done));
  await page.route("**/track", async (route) => {
    const response = await route.fetch();
    await held;
    await route.fulfill({ response });
  });
  const save = drawer.getByRole("button", { name: "Save", exact: true });
  await button("+ Log drink").click();
  await drawer.getByLabel("Volume (ml)").fill("500");
  await save.click();
  await page.keyboard.press("Escape");
  await drawer.waitFor({ state: "hidden" });
  await button("+ Log supplement").click();
  await drawer.getByLabel("Supplement", { exact: true }).fill("Iron");
  answer();
  await button(/500 ml/)
    .or(page.getByText(/500 ml/))
    .first()
    .waitFor({ state: "attached" });
  assert.equal(
    await drawer.getByLabel("Supplement", { exact: true }).inputValue(),
    "Iron",
  );
  await save.click();
  await drawer.waitFor({ state: "hidden" });
  assert.equal((await recordsOf("supplement")).length, 1);
});
