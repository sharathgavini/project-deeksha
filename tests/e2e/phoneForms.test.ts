// Screens and forms on a phone. Chromium does not draw the date and time fields
// of an iPhone, so the tests give native ones the wide shape they have there.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Item } from "../../src/contracts/plan.ts";
import type { Rec } from "../../src/contracts/records.ts";
import { block } from "../fixtures/plan.ts";
import { planOf } from "../fixtures/replaced.ts";
import { sampleContent } from "../../scripts/sampleContent.ts";
import { on, openApp, today, type App, unfold } from "../helpers/app.ts";

const rent: Item = {
  ...{ id: "a", title: "Pay rent", area: "Life", date: today },
  ...{ time: "", note: "", status: "Pending" },
};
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

// What lies over something else, leaves the screen, or does not line up with
// the field beside it, on the screen or in the dialog in front.
const faults = (page: App["page"]) =>
  page.evaluate(() => {
    // Safari keeps its own size for a native control. Only one without the
    // native look follows the page.
    for (const el of document.querySelectorAll<HTMLElement>(
      "[type=date],[type=time]",
    ))
      if (getComputedStyle(el).appearance !== "none")
        el.style.cssText = "min-width:240px;height:48px";
    // It also ignores min-height on a select.
    const bare = [...document.querySelectorAll("select")].filter((el) => {
      el.style.cssText = "min-height:0;line-height:1";
      return getComputedStyle(el).backgroundImage === "none";
    });
    const front =
      [...document.querySelectorAll("dialog[open]")].at(-1) ??
      document.querySelector("main")!;
    const found = bare.map(() => "a select has no arrow");
    const name = (el: Element) =>
      (
        el.getAttribute("aria-label") ||
        el.closest("label")?.firstChild?.textContent ||
        el.textContent ||
        ""
      ).slice(0, 30);
    const pinned = (el: Element) => {
      for (let at: Element | null = el; at && at !== front;)
        if (getComputedStyle(at).position === "sticky") return at;
        else at = at.parentElement;
      return null;
    };
    const all = [...front.querySelectorAll("button, input, select, textarea")]
      .filter(
        (el) =>
          el.checkVisibility({ opacityProperty: true }) &&
          el.getBoundingClientRect().width > 1,
      )
      .map((el) => ({
        el,
        box: el.getBoundingClientRect(),
        bar: pinned(el),
        field: el.matches("select, input:not([type=checkbox])"),
      }));
    for (const [i, a] of all.entries()) {
      if (a.box.left < -1 || a.box.right > innerWidth + 1)
        found.push(name(a.el) + " leaves the screen");
      for (const b of all.slice(i + 1)) {
        if (a.bar !== b.bar) continue;
        const wide =
          Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left);
        const high =
          Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top);
        const both = name(a.el) + " and " + name(b.el);
        if (wide > 1 && high > 1) found.push(both + " overlap");
        else if (
          a.field &&
          b.field &&
          high > 20 &&
          (Math.abs(a.box.top - b.box.top) > 1 ||
            Math.abs(a.box.height - b.box.height) > 1)
        )
          found.push(both + " do not line up");
      }
    }
    // An action beside a heading stands on its line and ends at the edge.
    const line = (el: Element) => {
      const mark = document.createElement("i");
      mark.style.cssText = "display:inline-block;width:0;height:0";
      el.append(mark);
      const { bottom } = mark.getBoundingClientRect();
      mark.remove();
      return bottom;
    };
    for (const title of front.querySelectorAll("h1, h2, h3")) {
      const row = title.closest(".heading") ?? title.parentElement!;
      const action = [...row.children].at(-1)!;
      if (
        !action.matches("button:not([aria-label])") ||
        !action.checkVisibility()
      )
        continue;
      const at = action.getBoundingClientRect();
      const { top, bottom } = title.getBoundingClientRect();
      if (at.top >= bottom || at.bottom <= top) continue;
      if (Math.abs(line(action) - line(title)) > 1)
        found.push(name(action) + " is not on the line of its heading");
      const text = document.createRange();
      text.selectNodeContents(action);
      const end = text.getBoundingClientRect().right;
      if (Math.abs(row.getBoundingClientRect().right - end) > 2)
        found.push(name(action) + " does not reach the edge");
    }
    return found;
  });

for (const width of [390, 375])
  test(`nothing overlaps or leaves a screen of ${width} pixels`, async (t) => {
    const gym = block("b", "Gym", today, "18:00");
    const app = await openApp(t, {
      width,
      items: [rent, gym],
      records: [
        ...routine,
        planOf("plan", gym, "Gym", ["Squat"]),
        ...sampleContent(on),
      ],
    });
    const { page, agenda, drawer, button, navigate, snapshot } = app;
    const look = async (name: string) => {
      assert.deepEqual(await faults(page), [], name);
      await snapshot(`phone-${name}-${width}`);
    };
    const shut = async () => {
      await page.keyboard.press("Escape");
      await drawer.waitFor({ state: "hidden" });
    };
    await look("today");
    await agenda.getByRole("button", { name: /^Gym/ }).click();
    await drawer.getByText("Change routine").click();
    await look("block");
    await shut();
    await navigate("Planner");
    await look("planner");
    await button("Templates").click();
    await page.getByLabel("Day template").waitFor();
    await button("Edit template").click();
    await drawer.waitFor();
    await look("template");
    await shut();
    await button("Plan week").click();
    await unfold(page, "Fill this week");
    await page.getByLabel("Copy from").waitFor();
    await look("week");
    await navigate("Health");
    for (const [view, add] of [
      ["Rides", "+ Log ride"],
      ["Sleep", "+ Log sleep"],
      ["Food", "+ Log other food"],
    ]) {
      await button(view).click();
      await button(add).waitFor();
      await look(view);
      await button(add).click();
      await drawer.getByRole("form").waitFor();
      await look(view + "-form");
      await shut();
    }
    await navigate("Create");
    await page.getByLabel("New idea").waitFor();
    await look("create");
    await button("Month").click();
    await look("create-month");
    await button(/^Sample: sunrise by the lake/)
      .first()
      .click();
    await look("create-item");
    for (const form of ["Edit content", "+ Plan session", "+ Plan post"]) {
      await button(form).click();
      await drawer.getByRole("form").waitFor();
      await look("create-" + form.replace(/\W+/g, ""));
      await button("Cancel").click();
      await button("Edit content").waitFor();
    }
    await shut();
    await navigate("Learn");
    await button("+ New topic").waitFor();
    await look("learn");
    await navigate("Progress");
    for (const tab of ["Goals", "Patterns", "Review"]) {
      await button(tab).click();
      await look(tab);
    }
    await button("+ Daily check-in").click();
    await drawer.getByLabel("Weight (kg)").waitFor();
    await look("check-in");
  });

test("the buttons of a form and of its question match on a phone", async (t) => {
  const { page, agenda, button, drawer, snapshot, smallTargets } =
    await openApp(t, { width: 390, items: [rent] });
  const boxes = (selector: string) =>
    page.locator(selector).evaluateAll((all) =>
      all.map((el) => {
        const { left, right, top, width, height } = el.getBoundingClientRect();
        return { left, right, top, width, height };
      }),
    );
  const theme = (name: string) =>
    page.evaluate((it) => {
      document.documentElement.dataset.theme = it;
    }, name);
  await agenda.getByRole("button", { name: /^Pay rent/ }).click();
  await button("Edit block").click();
  const title = page.getByLabel("Title");
  await title.waitFor();
  // Also a time that is empty.
  assert.deepEqual(await faults(page), []);
  // Remove stands above the bar.
  const [save, cancel, more] = await boxes(".editor .buttons button");
  assert.equal(more, undefined);
  assert.equal(save.height, cancel.height);
  assert(cancel.left - save.right >= 12);
  // Save takes the room that is left, as in the other forms.
  assert(save.width > cancel.width + 40);
  const [field] = await boxes(".editor input");
  assert(Math.abs(field.left - save.left) < 1);
  assert(Math.abs(field.right - cancel.right) < 1);
  for (const it of ["dark", "light"]) {
    await theme(it);
    await snapshot("phone-form-" + it);
  }

  // Opened by touch the question shows no ring, by keyboard it does.
  await title.fill("Pay the rent");
  const question = page.getByRole("alertdialog");
  const keep = question.getByRole("button", { name: "Keep editing" });
  const ring = () => keep.evaluate((el) => getComputedStyle(el).outlineStyle);
  await button("Cancel").click();
  await keep.waitFor();
  assert(await keep.evaluate((el) => el === document.activeElement));
  assert.equal(await ring(), "none");
  const [a, b] = await boxes(".unsaved button");
  assert.deepEqual([a.top, a.height], [b.top, b.height]);
  assert(Math.abs(a.width - b.width) < 1);
  assert(b.left - a.right >= 12);
  assert.deepEqual(await smallTargets(".unsaved button"), []);
  for (const it of ["light", "dark"]) {
    await theme(it);
    await snapshot("phone-question-" + it);
  }
  await page.keyboard.press("Tab");
  await page.keyboard.press("Shift+Tab");
  assert.equal(await ring(), "solid");
  await page.keyboard.press("Escape");
  await question.waitFor({ state: "hidden" });
  await button("Cancel").focus();
  await page.keyboard.press("Enter");
  await keep.waitFor();
  assert.equal(await ring(), "solid");
  assert.equal(await drawer.count(), 0);
});
