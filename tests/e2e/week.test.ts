import assert from "node:assert/strict";
import { test } from "node:test";
import { on, openApp, today, unfold } from "../helpers/app.ts";
import { routine } from "../../web/features/planner/schedule.ts";
import { monday, shift } from "../../web/shared/dates.ts";
import { sampleChanges } from "../../scripts/sample.ts";
import { block } from "../fixtures/plan.ts";
import { stepLog } from "../fixtures/strength.ts";
import { planFrom } from "../../web/features/agenda/routines.ts";
import type { Account } from "../../src/contracts/api.ts";
import type { Item } from "../../src/contracts/plan.ts";
import type { Rec } from "../../src/contracts/records.ts";

// Today has its usual blocks, with a rehab routine on one of them. Seven days
// later only a shorter day is chosen, unless the week is already planned.
const reduced = on(7);
const weekItems = [
  // Done, with a note, which is what a copy must not take along.
  ...routine(today, "Normal").map((i) => ({
    ...i,
    status: "Done" as const,
    note: "Felt good",
  })),
  block("far", "Dentist", on(60), "11:00"),
];
const nextWeekItems = routine(reduced, "Minimum");
const kneeRoutine: Rec<"routine"> = {
  kind: "routine",
  id: "knee",
  parent: null,
  archived: false,
  body: {
    title: "Knee rehab",
    area: "Health",
    objective: "",
    steps: [{ item: "bridge", amount: "2 × 10", minutes: null }],
  },
};
const bridge: Rec<"library"> = {
  kind: "library",
  id: "bridge",
  parent: null,
  archived: false,
  body: {
    title: "Glute bridge",
    instructions: "",
    link: "",
    amount: "",
    minutes: null,
  },
};
const rehabToday = weekItems.find(
  (i) => i.date === today && i.title.startsWith("Rehab"),
)!;
const kneePlan = planFrom(kneeRoutine, [bridge], rehabToday);
const weekRecords: Rec[] = [
  bridge,
  kneeRoutine,
  kneePlan,
  stepLog(kneePlan.id, "0", today, { state: "Done" }),
  ...sampleChanges(today),
  {
    kind: "prep",
    id: "prepared",
    parent: "northstar-design",
    archived: false,
    body: { entry: "mock" },
  },
];

test("a copied week is a draft until it is confirmed, once", async (t) => {
  const { page, button, navigate, snapshot, read, itemsOf, elsewhere } =
    await openApp(t, {
      records: weekRecords,
      // The mock interview prepares a round, so a copy leaves it out.
      items: [...weekItems, block("mock", "Mock interview", today, "15:00")],
      modes: { [reduced]: "Minimum" },
    });
  const dayInput = page.getByLabel("Day", { exact: true });
  const other = block("other", "From the phone", on(-14), "05:30");

  const target = monday(reduced);
  await navigate("Planner");
  await dayInput.fill(reduced);
  await page.getByLabel("Day type").selectOption("Minimum");
  await page.getByRole("status").getByText("Saved").waitFor();
  const nextWeek = async () =>
    (await itemsOf()).filter((i) => i.date >= target);
  const before = await read();
  const early = await nextWeek();
  await button("Plan week").click();
  const week = page.getByRole("region", { name: "Week plan" });
  const dayOf = week.getByRole("region", {
    name: new Date(reduced).toLocaleDateString("en-IN", {
      weekday: "long",
      timeZone: "UTC",
    }),
  });
  const row = (name: RegExp) => dayOf.getByRole("button", { name });
  for (const width of [375, 1320]) {
    await page.setViewportSize({ width, height: 900 });
    await unfold(page, "Fill this week");
    await button("Copy week").click();
    await week.getByText(/\d+ new blocks/).waitFor();
    await row(/Study · 20 min.*New/).waitFor();
    await snapshot("week-" + width);
    await button("Discard").click();
    await week.getByText("No changes to confirm.").waitFor();
    assert.equal(await row(/Study/).count(), 0);
  }
  // Nothing was saved, and a preview is gone after a reload.
  assert.deepEqual(await read(), before);
  await page.setViewportSize({ width: 375, height: 800 });
  await unfold(page, "Fill this week");
  await button("Copy week").click();
  // Each week has its own draft. Only the week on screen can be saved.
  await week.getByText(/\d+ new blocks/).waitFor();
  const left = await button("Previous week").boundingBox(),
    right = await button("Next week").boundingBox();
  assert.ok(left && right && left.y === right.y && right.x - left.x > 190);
  await button("Next week").click();
  await week.getByText("No changes to confirm.").waitFor();
  assert.equal(await button("Confirm week").count(), 0);
  await week.getByText("Also not saved:").waitFor();
  await snapshot("week-other");
  await unfold(page, "Fill this week");
  await button("Copy week").click();
  await week.getByText(/\d+ new blocks/).waitFor();
  await button("Discard").click();
  await week.getByText("No changes to confirm.").waitFor();
  await unfold(page, "Fill this week");
  await button("Copy week").click();
  await week.getByText(/\d+ new blocks/).waitFor();
  await button("Previous week").click();
  await week.getByText(/\d+ new blocks/).waitFor();
  await row(/Gym with wife.*New/).waitFor();
  // The draft survives a look at another screen.
  await navigate("Today");
  await navigate("Planner");
  await row(/Gym with wife/).click();
  await week.getByLabel(/^Swap Gym/).selectOption({
    label: await week
      .getByLabel(/^Swap Gym/)
      .locator("option", { hasText: "Rehab" })
      .first()
      .innerText(),
  });
  await button("Swap times").click();
  await row(/20:30.*Gym with wife.*New/).waitFor();
  await row(/09:00.*Rehab as prescribed.*Knee rehab/).waitFor();
  await snapshot("week-swap");
  await elsewhere(() => ({ ...other, note: "Later" }));
  await button("Confirm week").click();
  await week
    .getByRole("alert")
    .getByText(/^Conflict/)
    .waitFor();
  await button("Confirm week").dblclick();
  await week.getByText("No changes to confirm.").waitFor();
  const confirmed = await nextWeek();
  const beyond = (all: Item[]) => all.filter((i) => i.date >= shift(target, 7));
  assert.deepEqual(beyond(confirmed), beyond(early));
  // The other week is still a preview.
  await week.getByText("Also not saved:").getByRole("button").click();
  await week.getByText(/\d+ new blocks/).waitFor();
  await button("Discard").click();
  await button("Previous week").click();
  assert.equal(await week.getByText("Also not saved:").count(), 0);
  assert(confirmed.length > early.length);
  assert.equal(new Set(confirmed.map((i) => i.id)).size, confirmed.length);
  assert(confirmed.every((i) => i.status === "Pending" && !i.note));
  const now = await read();
  const plans = (all: Account) =>
    all.records.filter((r) => r.kind === "plan" && !r.archived);
  assert.equal(plans(now).length, plans(before).length + 1);
  for (const kind of ["progress", "round", "prep"]) {
    const kept = before.records.filter((r) => r.kind === kind);
    assert(kept.length, kind);
    assert.deepEqual(
      now.records.filter((r) => r.kind === kind),
      kept,
    );
  }
  assert(!confirmed.some((i) => i.title === "Mock interview"));
  // The swapped times were saved, and a second copy has nothing to add.
  await page.reload();
  await navigate("Planner");
  await button("Plan week").click();
  // A phone shows one day, chosen from the strip.
  await week
    .getByRole("group", { name: "Day of the week" })
    .getByRole("button", { name: /^Wednesday/ })
    .click();
  await row(/20:30.*Gym with wife/).waitFor();
  await unfold(page, "Fill this week");
  await button("Copy week").click();
  await week.getByText(/already planned/).waitFor();
  assert.deepEqual(await nextWeek(), confirmed);
});

test("a swap waits as a pair when one side changed elsewhere", async (t) => {
  const { page, button, navigate, snapshot, itemsOf, elsewhere } =
    await openApp(t, { items: [...weekItems, ...nextWeekItems] });
  const target = monday(on(7));
  const dayInput = page.getByLabel("Day", { exact: true });

  await navigate("Planner");
  await dayInput.fill(reduced);
  await button("Plan week").click();
  const nextWeek = async () =>
    (await itemsOf()).filter((i) => i.date >= target);
  const week = page.getByRole("region", { name: "Week plan" });
  const dayOf = week.getByRole("region", {
    name: new Date(reduced).toLocaleDateString("en-IN", {
      weekday: "long",
      timeZone: "UTC",
    }),
  });
  const row = (name: RegExp) => dayOf.getByRole("button", { name });
  const confirmed = await nextWeek();
  const swapWith = async (name: string) => {
    await row(/Gym with wife/).click();
    const choice = week.getByLabel(/^Swap Gym/);
    await choice.selectOption({
      label: await choice
        .locator("option", { hasText: name })
        .first()
        .innerText(),
    });
    await button("Swap times").click();
    await week.getByText("2 moved blocks. Not saved yet.").waitFor();
  };
  const saved = (name: RegExp) =>
    confirmed.find((i) => i.date === reduced && name.test(i.title));
  const gymBlock = saved(/^Gym/),
    sleep = saved(/^Sleep/);
  assert(gymBlock && sleep);
  const held = week.getByRole("alert").getByText(/neither has moved/);
  for (const [change, answer] of [
    [{ time: "21:15" }, "Keep as they are"],
    [{ time: "21:45" }, "Swap again"],
  ] as const) {
    await swapWith("Sleep");
    await elsewhere(() => ({ ...sleep, ...change }));
    await button("Confirm week").click();
    await held.waitFor();
    await snapshot("week-held");
    assert(await button("Confirm week").isDisabled());
    const now = await nextWeek();
    assert.equal(now.find((i) => i.id === gymBlock.id)?.time, gymBlock.time);
    await button(answer).click();
    await held.waitFor({ state: "detached" });
  }
  await row(/21:45.*Gym with wife.*Moved/).waitFor();
  await button("Discard").click();
  await elsewhere(() => sleep);
  await unfold(page, "Fill this week");
  await button("Copy week").click();
  await week.getByText(/already planned/).waitFor();
  await page.reload();
  await navigate("Planner");
  await button("Plan week").click();
  await row(/09:00.*Gym with wife/).waitFor();
  await unfold(page, "Fill this week");
  await button("Copy week").click();
  await week.getByText(/already planned/).waitFor();
  assert.deepEqual(await nextWeek(), confirmed);
});

test("a template fills in what is missing and leaves the rest", async (t) => {
  const { page, button, navigate } = await openApp(t, {
    items: [block("gym", "Gym with wife", on(7), "09:00")],
    modes: { [on(7)]: "Minimum" },
  });
  const reduced = on(7);
  const dayInput = page.getByLabel("Day", { exact: true });

  await navigate("Planner");
  await dayInput.fill(reduced);
  await button("Plan week").click();
  const week = page.getByRole("region", { name: "Week plan" });
  const dayOf = week.getByRole("region", {
    name: new Date(reduced).toLocaleDateString("en-IN", {
      weekday: "long",
      timeZone: "UTC",
    }),
  });
  const row = (name: RegExp) => dayOf.getByRole("button", { name });
  await unfold(page, "Fill this week");
  await week.getByLabel("Template").selectOption("Rest");
  await unfold(page, "Fill this week");
  await button("Add template").click();
  await week.getByText(/\d+ new blocks/).waitFor();
  await row(/09:00.*Gym with wife/).waitFor();
  await row(/Study · 20 min/).waitFor();
  await button("Discard").click();
  await button("Entries").click();
  await button("+ New entry").waitFor();
});

test("a week with nothing but removed blocks is not offered to copy", async (t) => {
  const { page, button, navigate } = await openApp(t, {
    items: [
      ...routine(on(-7), "Normal"),
      ...routine(today, "Normal").map((i) => ({ ...i, removed: today })),
    ],
  });
  await navigate("Planner");
  await button("Plan week").click();
  await unfold(page, "Fill this week");
  assert.equal(await page.getByLabel("Copy from").inputValue(), monday(on(-7)));
});
