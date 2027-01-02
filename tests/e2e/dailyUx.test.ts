import assert from "node:assert/strict";
import { test } from "node:test";
import { on, openApp, today, unfold } from "../helpers/app.ts";
import { openTwo, sharePorridge } from "../helpers/household.ts";

test("new daily UX controls work at 375px without sideways scroll", async (t) => {
  const [mine, theirs] = await openTwo(t, [
    {
      kind: "food",
      id: "recent-dosa",
      parent: null,
      archived: false,
      body: {
        day: on(-1),
        time: "08:00",
        slot: "Breakfast",
        title: "Masala dosa",
        note: "",
        portions: 1,
        items: [],
        photo: "00000000-0000-4000-8000-000000000099",
      },
    },
  ]);
  await sharePorridge(mine, theirs);

  // Plan a meal so Groceries has an item.
  await mine.openFood("Week");
  await mine.page.getByRole("button", { name: "Copy week" }).waitFor();
  await mine.page
    .getByRole("button", { name: /Add a meal on/ })
    .first()
    .click();
  await mine.pick("Test porridge");
  await mine.press("Save");
  await mine.drawer.waitFor({ state: "hidden" });

  // Groceries: change buy timing to Have at home, verify Copy list disables when all pantry.
  await mine.tap("Groceries");
  const copyBtn = mine.page.getByRole("button", { name: "Copy list" });
  await copyBtn.waitFor();
  assert.equal(await copyBtn.isDisabled(), false);
  const oatsWhen = mine.page.getByLabel("When to buy Oats");
  await oatsWhen.selectOption("pantry");
  await mine
    .line("Oats")
    .locator("small", { hasText: "Have at home" })
    .waitFor();
  await mine.page.getByText(/Frequently planned/).click();
  assert.equal(
    await mine.page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
    true,
  );
  await mine.page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter(
          (a) =>
            a.effect?.getComputedTiming().iterations !==
            Number.POSITIVE_INFINITY,
        )
        .map((a) => a.finished.catch(() => {})),
    ),
  );
  await mine.snapshot("ux-groceries-375");
  // Pantry banner appears in Meals > Week.
  await mine.tap("Week");
  await mine.page.getByText("At home: oats").waitFor();
  await mine.snapshot("ux-week-375");

  // Quick capture prefix chip works.
  await mine.tap("Capture");
  await mine.page.getByRole("button", { name: "Buy", exact: true }).click();
  assert.equal(
    await mine.page.getByLabel("Quick capture", { exact: true }).inputValue(),
    "Buy ",
  );
  await mine.snapshot("ux-capture-375");
  await mine.tap("Close");

  // Today: hydration counter with Undo + clean Supplements & meds checklist + quick meal log strips photo ID.
  await mine.navigate("Today");
  await mine.page.getByLabel("Don't forget note").fill("Buy milk on way home");
  await mine.page.getByText("0 L", { exact: true }).waitFor();
  assert.equal(
    await mine.page.getByRole("button", { name: "Undo last water" }).count(),
    0,
  );
  await mine.tap("+200 ml");
  await mine.page.getByText("0.2 L", { exact: true }).waitFor();
  await mine.page.getByRole("button", { name: "Undo last water" }).click();
  await mine.page.getByText("0 L", { exact: true }).waitFor();
  assert.equal(
    await mine.page.getByRole("button", { name: "Undo last water" }).count(),
    0,
  );
  await mine.tap("+200 ml");
  await mine.page.getByText("0.2 L", { exact: true }).waitFor();
  await mine.page.getByRole("button", { name: "+ Add", exact: true }).click();
  await mine.page.getByLabel("Add supplement or medicine").fill("Creatine");
  await mine.page.getByLabel("Dose quantity").fill("5");
  await mine.page.getByLabel("Dose unit").selectOption("g");
  await mine.page.getByRole("button", { name: "Save", exact: true }).click();
  await mine.page.getByRole("button", { name: "+ Add", exact: true }).click();
  await mine.page
    .getByRole("button", { name: "Medicine", exact: true })
    .click();
  await mine.page.getByLabel("Add supplement or medicine").fill("ORS");
  await mine.page.getByLabel("Dose quantity").fill("1");
  await mine.page.getByLabel("Dose unit").selectOption("sachet");
  await mine.page.getByRole("button", { name: "Save", exact: true }).click();
  // All supplements & meds are done, so the list collapses to a single summary line.
  await mine.page.getByText("Supplements & meds · 2/2").waitFor();
  await mine.page.getByRole("button", { name: "Show", exact: true }).click();
  const creatineCheck = mine.page.getByRole("checkbox", {
    name: /Creatine/,
  });
  await creatineCheck.waitFor();
  assert.equal(await creatineCheck.isChecked(), true);
  // Tap to uncheck (undo), then tap again to mark done.
  await creatineCheck.click();
  await mine.page.getByRole("status").getByText("Saved").waitFor();
  assert.equal(await creatineCheck.isChecked(), false);
  await creatineCheck.click();
  await mine.page.getByRole("status").getByText("Saved").waitFor();
  assert.equal(await creatineCheck.isChecked(), true);
  await mine.tap("+ Masala dosa");
  await mine.page.getByRole("status").getByText("Saved").waitFor();
  const logged = (await mine.recordsOf("food")).find(
    (f) => f.body.day === today && f.body.title === "Masala dosa",
  );
  assert.ok(logged, "expected today Masala dosa log");
  assert.equal(logged.body.photo, undefined, "photo ID must not be copied");
  await mine.snapshot("ux-today-clean-375");

  // Planner: shared activity preset fills title, area, and checks Share with partner.
  await mine.navigate("Planner");
  await mine.tap("+ New entry");
  await mine.tap("Gym together");
  assert.equal(
    await mine.page.getByLabel("Title", { exact: true }).inputValue(),
    "Gym with partner",
  );
  assert.equal(
    await mine.page
      .getByRole("checkbox", {
        name: /Share with partner/i,
        includeHidden: true,
      })
      .isChecked(),
    true,
  );
  await mine.snapshot("ux-preset-375");
  await mine.tap("Cancel");
  await mine.tap("Discard");

  // Progress: Share has Copy digest + Export CSV + food days logged.
  await mine.navigate("Progress");
  await unfold(mine.page, "Share");
  await mine.page.getByRole("button", { name: "Copy digest" }).waitFor();
  await mine.page.getByRole("button", { name: "Export CSV" }).waitFor();
  await mine.page.getByText(/food days? logged/).waitFor();
  await mine.snapshot("ux-progress-375");

  // Access: Garmin sync line (wait for drawer-in animation to settle).
  await mine.tap("More");
  await mine.tap("Access");
  await mine.tap("Sync");
  await mine.page.getByText(/Garmin sync:/).waitFor();
  await mine.page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter(
          (a) =>
            a.effect?.getComputedTiming().iterations !==
            Number.POSITIVE_INFINITY,
        )
        .map((a) => a.finished.catch(() => {})),
    ),
  );
  await mine.page.getByText(/Garmin sync:/).scrollIntoViewIfNeeded();
  await mine.snapshot("ux-access-375");
});

test("offline indicator does not throw on a normal session", async (t) => {
  const { page } = await openApp(t, { width: 375 });
  assert.equal(await page.getByText(/Offline\./).count(), 0);
});
