import assert from "node:assert/strict";
import { test } from "node:test";
import { openApp, today } from "../helpers/app.ts";
import { block } from "../fixtures/plan.ts";
import { sampleChanges } from "../../scripts/sample.ts";
import { routine } from "../../web/features/planner/schedule.ts";

const title =
  "Review the notes from the interview and write down every open question";

test("every area fits and can be tapped at three widths", async (t) => {
  const { page, button, agenda, navigate, snapshot, smallTargets } =
    await openApp(t, {
      records: sampleChanges(today),
      items: [
        ...routine(today, "Normal"),
        block("long", title, today, "11:00"),
      ],
    });
  const referral = page.getByRole("button", { name: /Northstar, Referral/ });
  const foodToday = page.getByRole("region", { name: "Food today" });
  for (const width of [375, 768, 1320]) {
    await page.setViewportSize({ width, height: 900 });
    for (const screen of ["Today", "Career", "Learn", "Health"]) {
      await navigate(screen);
      if (screen === "Today") await agenda.getByText(title).waitFor();
      if (screen === "Career") await referral.waitFor();
      if (screen === "Learn") await button("+ New topic").waitFor();
      if (screen === "Health") await foodToday.waitFor();
      const active = page.locator("nav:visible [aria-current]");
      // The dock of a computer has every screen, the bar of a phone has three.
      const inMenu = width <= 850 && screen !== "Today";
      assert.equal((await active.innerText()).trim(), inMenu ? "More" : screen);
      await page.mouse.move(0, 0);
      await page.evaluate(() => document.querySelector("main")!.scrollTo(0, 0));
      await snapshot(screen + "-" + width);
      const small = await smallTargets("button, input, select, summary");
      assert.deepEqual(small, [], screen + " at " + width);
    }
  }
});
