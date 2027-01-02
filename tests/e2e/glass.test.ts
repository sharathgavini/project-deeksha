import assert from "node:assert/strict";
import { test } from "node:test";
import type { Page } from "@playwright/test";
import type { Rec } from "../../src/contracts/records.ts";
import { block } from "../fixtures/plan.ts";
import { on, openApp, today } from "../helpers/app.ts";

const night = (day: string, minutes: number): Rec => ({
  kind: "sleep",
  id: "sleep-" + day,
  parent: null,
  archived: false,
  body: { day, minutes, bed: "", wake: "", quality: null, note: "" },
});
const ride = (day: string, km: number): Rec => ({
  kind: "ride",
  id: "ride-" + day,
  parent: null,
  archived: false,
  body: {
    day,
    time: "06:00",
    km,
    minutes: 60,
    power: null,
    entry: "",
    note: "",
  },
});

test("the cards of Today show the figures of Progress, and say what is missing", async (t) => {
  const { page, navigate, snapshot } = await openApp(t, {
    items: [
      { ...block("a", "Walk", today, "07:00"), status: "Done" },
      block("b", "Read", today, "18:00"),
    ],
    records: [night(today, 420), night(on(-7), 400), ride(today, 21)],
  });
  const glance = page.getByRole("region", { name: "This week" });
  await glance.getByRole("button", { name: /^Sleep: 7h 0m/ }).waitFor();
  await glance.getByRole("button", { name: /^Cycling: 21 km/ }).waitFor();
  // Nothing recorded is not zero, and needs no card.
  assert.equal(
    await glance.getByRole("button", { name: /^Body weight/ }).count(),
    0,
  );
  await page.getByRole("heading", { name: "1 of 2 done.", level: 1 }).waitFor();
  await page
    .getByRole("img", { name: "Day timeline, 2 timed, 1 done" })
    .waitFor();
  await snapshot("glass-today");
  await glance.getByRole("button", { name: /^Cycling/ }).click();
  await page.getByRole("heading", { name: "Health", level: 1 }).waitFor();
  await navigate("Progress");
  await page.getByRole("button", { name: /^Sleep .*7h 0m/ }).waitFor();
  await page.getByRole("button", { name: /^Cycling .*21 km/ }).waitFor();
  await navigate("Today");
  await glance.waitFor();
  // Another day has no cards of this week.
  await page.getByRole("button", { name: "Previous day" }).click();
  await glance.waitFor({ state: "detached" });
});

// Black, the theme at first, has no picture.
const evening = async (page: Page) => {
  await page.evaluate(() => localStorage.setItem("deeksha.dark", "Evening"));
  await page.reload();
  await page.getByRole("heading", { level: 1 }).waitFor();
};

test("themes are chosen in More, and the header goes back to the dark one", async (t) => {
  const { page, button, smallTargets, snapshot } = await openApp(t, {
    width: 390,
  });
  const scene = () =>
    page.evaluate(
      () => getComputedStyle(document.body, "::after").backgroundImage,
    );
  const choose = async (name: string) => {
    await button("More").click();
    await page.getByRole("radio", { name }).check();
  };
  assert.doesNotMatch(await scene(), /url/);
  await button("More").click();
  assert(await page.getByRole("radio", { name: "Black" }).isChecked());
  // A background would not show.
  assert.equal(await page.getByLabel("Background").count(), 0);
  assert.deepEqual(await smallTargets(".menu .themes label"), []);
  await snapshot("themes");
  await button("Close menu").click();
  await choose("Sunset");
  await page.getByLabel("Background").waitFor();
  await button("Close menu").click();
  await page.waitForFunction(() =>
    getComputedStyle(document.body, "::after").backgroundImage.includes(
      "sea-sunset",
    ),
  );
  await button("Use light mode").click();
  await page.reload();
  await button("Use dark mode").click();
  await page.reload();
  await button("More").click();
  assert(await page.getByRole("radio", { name: "Sunset" }).isChecked());
  await button("Close menu").click();
  await choose("Black");
  await page.waitForFunction(
    () =>
      !getComputedStyle(document.body, "::after").backgroundImage.includes(
        "url",
      ),
  );
});

test("the scene loads in both themes, and every card can do without blur", async (t) => {
  const { page, server, snapshot } = await openApp(t, { width: 390 });
  await evening(page);
  const scene = () =>
    page.evaluate(
      () =>
        getComputedStyle(document.body, "::after").backgroundImage.match(
          /url\("([^"]+)"\)/,
        )![1],
    );
  const shows = async (name: string) => {
    await page.waitForFunction(
      (part) =>
        getComputedStyle(document.body, "::after").backgroundImage.includes(
          part,
        ),
      "/" + name + "-",
    );
    return scene();
  };
  const night = await shows("sea-dark");
  await page.getByRole("button", { name: "Use light mode" }).click();
  const morning = await shows("sea-light");
  assert.notEqual(night, morning);
  for (const url of [night, morning]) {
    assert(url.startsWith(server.origin + "/assets/"), url);
    const answer = await page.request.get(url);
    assert.equal(answer.status(), 200);
    assert.equal(answer.headers()["content-type"], "image/webp");
  }
  await snapshot("glass-morning");
  const glass = () =>
    page.evaluate(
      () =>
        getComputedStyle(
          document.querySelector('section[aria-label="Agenda"]')!,
        ).backgroundColor,
    );
  assert.match(await glass(), /^rgba\(/);
  const devtools = await page.context().newCDPSession(page);
  await devtools.send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-transparency", value: "reduce" }],
  });
  assert.match(await glass(), /^rgb\(/);
});

test("the dock names each screen for the keyboard", async (t) => {
  const { page, button } = await openApp(t);
  await button("Career").focus();
  // As after a key, not after a touch.
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  const name = button("Career").locator(".navName");
  assert.equal(await name.evaluate((el) => getComputedStyle(el).opacity), "1");
  await page.keyboard.press("Enter");
  await page.getByRole("heading", { name: "Career", level: 1 }).waitFor();
});

test("each screen has its scene, until one is chosen for all", async (t) => {
  const { page, navigate, button, smallTargets, snapshot } = await openApp(t, {
    width: 390,
  });
  const shows = (name: string) =>
    page.waitForFunction(
      (part) =>
        getComputedStyle(document.body, "::after").backgroundImage.includes(
          part,
        ),
      "/" + name + "-",
    );
  await evening(page);
  await shows("sea-dark");
  await navigate("Planner");
  await shows("road-dark");
  await navigate("Health");
  await shows("cycling-dark");
  await page.getByRole("button", { name: "Use light mode" }).click();
  await shows("cycling-light");
  await button("More").click();
  const choice = page.getByLabel("Background");
  assert.equal(await choice.inputValue(), "");
  assert.deepEqual(await smallTargets("dialog[open] footer select"), []);
  await choice.selectOption("Cliffs");
  await shows("cliffs-light");
  await snapshot("glass-background");
  await button("Close menu").click();
  await navigate("Today");
  await shows("cliffs-light");
  await page.reload();
  await shows("cliffs-light");
  await button("More").click();
  await choice.selectOption("By screen");
  await shows("sea-light");
});

test("a picture that does not load leaves the one before it", async (t) => {
  const { page, navigate } = await openApp(t);
  await evening(page);
  await page.waitForFunction(() =>
    getComputedStyle(document.body, "::after").backgroundImage.includes(
      "sea-dark",
    ),
  );
  await page.route("**/road-*.webp", (route) => route.abort());
  const failed = page.waitForEvent("requestfailed");
  await navigate("Planner");
  await failed;
  assert.match(
    await page.evaluate(
      () => getComputedStyle(document.body, "::after").backgroundImage,
    ),
    /sea-dark/,
  );
});
