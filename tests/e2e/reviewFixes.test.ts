// What the review of these fixes found where the parts of them meet.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Rec } from "../../src/contracts/records.ts";
import { block } from "../fixtures/plan.ts";
import { planOf } from "../fixtures/replaced.ts";
import { on, openApp, today } from "../helpers/app.ts";

const set = { parent: null, archived: false };
const routine: Rec[] = [
  {
    ...{ kind: "library", id: "Squat", ...set },
    body: {
      ...{ title: "Squat", instructions: "", link: "", amount: "", demo: "" },
      ...{ minutes: null, category: "Gym" },
    },
  },
  {
    ...{ kind: "routine", id: "routine", ...set },
    body: {
      ...{ title: "Strength", area: "Health", objective: "" },
      steps: [{ item: "Squat", amount: "", minutes: null }],
    },
  },
];

test("typed sets survive when the block of a running routine is removed elsewhere", async (t) => {
  const gym = block("a", "Gym", today, "18:00");
  const { agenda, drawer, elsewhere } = await openApp(t, {
    items: [gym],
    records: [...routine, planOf("plan", gym, "Gym", ["Squat"])],
  });
  await agenda.getByRole("button", { name: /^Gym/ }).click();
  await drawer.getByRole("button", { name: "Start routine" }).click();
  const load = drawer.getByLabel("Set 1 Load (kg)");
  await load.fill("42.5");
  await elsewhere((items) => ({ ...items[0], removed: today }));
  await drawer.getByRole("button", { name: "Save and continue" }).click();
  await drawer.getByText("This block was removed.").waitFor();
  assert.equal(await load.inputValue(), "42.5");
  await drawer.getByRole("button", { name: "Restore", exact: true }).click();
  await drawer
    .getByText("This block was removed.")
    .waitFor({ state: "hidden" });
  assert.equal(await load.inputValue(), "42.5");
});

test("the question about typed work shows while an older day loads", async (t) => {
  const { page, drawer, button, navigate } = await openApp(t);
  await navigate("Progress");
  await button("+ Daily check-in").click();
  await drawer.getByLabel("Weight (kg)").fill("72.4");
  await page.route("**/history", (route) => route.abort());
  await drawer.getByLabel("Check-in date").fill(on(-400));
  await drawer.getByRole("button", { name: "Close details" }).click();
  const box = page.getByRole("alertdialog", { name: "Discard changes?" });
  await box.getByRole("button", { name: "Discard" }).click({ timeout: 5000 });
  await drawer.waitFor({ state: "hidden" });
});

test("Next up moves on when the page is opened again later", async (t) => {
  const { page } = await openApp(t, {
    items: [
      block("a", "Morning ride", today, "09:30"),
      block("b", "Evening gym", today, "18:00"),
    ],
  });
  const next = page.getByRole("region", { name: "Next action" });
  await next.getByRole("button", { name: "Morning ride" }).waitFor();
  await page.clock.setFixedTime(new Date(today + "T15:00:00+05:30"));
  await page.evaluate(() => dispatchEvent(new Event("focus")));
  await next
    .getByRole("button", { name: "Evening gym" })
    .waitFor({ timeout: 5000 });
});

test("signing out after Discard does not ask a second time", async (t) => {
  const { page, button, agenda } = await openApp(t, {
    items: [block("a", "Pay rent", today, "11:00")],
  });
  const asked: string[] = [];
  page.on("dialog", (dialog) => {
    asked.push(dialog.type());
    void dialog.accept();
  });
  await agenda.getByText("Pay rent").click();
  await button("Edit block").click();
  await page.getByLabel("Title", { exact: true }).fill("Pay the rent");
  await button("More").click();
  await button("Sign out").click();
  await page
    .getByRole("alertdialog", { name: "Discard changes?" })
    .getByRole("button", { name: "Discard" })
    .click();
  await button("Sign in").waitFor();
  assert.deepEqual(asked, []);
});
