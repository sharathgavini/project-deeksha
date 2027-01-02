import assert from "node:assert/strict";
import type { TestContext } from "node:test";
import type { Locator } from "@playwright/test";
import type {
  Shared,
  SharedChange,
  SharedKind,
} from "../../src/contracts/household.ts";
import type { Rec } from "../../src/contracts/records.ts";
import { porridge } from "../fixtures/plan.ts";
import { openApp, today, type App } from "./app.ts";

export const dishField = (drawer: Locator, n = 1) =>
  drawer.getByRole("textbox", {
    name: n > 1 ? "Dish " + n : "Dish",
    exact: true,
  });
// One that was planned or logged before, or a recipe.
export async function pickDish(drawer: Locator, name: string, n = 1) {
  await dishField(drawer, n).fill(name);
  await drawer
    .getByRole("group", { name: "Pick a dish" })
    .getByRole("button", { name: new RegExp("^" + name) })
    .click();
}
// Portions, ingredients and the note of every dish.
export async function openMore(drawer: Locator) {
  const shut = drawer.locator("details:not([open]) > summary", {
    hasText: "Portions and ingredients",
  });
  while (await shut.count()) await shut.first().click();
}

// The taps that both people make on the food screens.
const taps = (app: App) => {
  const { page, drawer, button } = app;
  // One person has to see what the other one changed arrive.
  page.setDefaultTimeout(12000);
  return {
    ...app,
    tap: (label: string | RegExp) => button(label).click(),
    press: (label: string | RegExp) =>
      drawer.getByRole("button", { name: label, exact: true }).click(),
    list: page.getByRole("region", { name: "Grocery list" }),
    line: (name: string) => page.locator(".groceries li", { hasText: name }),
    // What is not needed to plan a meal.
    more: () => openMore(drawer),
    dish: (n = 1) => dishField(drawer, n),
    pick: (name: string, n = 1) => pickDish(drawer, name, n),
    openFood: async (view: "Week" | "Groceries") => {
      await app.navigate("Meals");
      await button(view).click();
      if (view === "Week") await showDays(app);
    },
  };
};
// On a phone every day but today shows how many meals it has, until opened.
export async function showDays({ page }: Pick<App, "page">) {
  // Without a household there are no days to show.
  await page
    .locator(".weekDays")
    .or(page.getByRole("button", { name: "Start a household" }))
    .first()
    .waitFor();
  const shut = page.locator('.foldDay[aria-expanded="false"]:visible');
  while (await shut.count()) await shut.first().click();
}
export type Person = ReturnType<typeof taps>;

// Two phones. Only the first person has the recipe.
export const openTwo = async (
  t: TestContext,
  records: Rec[] = [],
  touch = false,
) => {
  const [mine, theirs] = await Promise.all([
    openApp(t, { width: 375, touch, records: [porridge, ...records] }),
    openApp(t, { width: 375 }),
  ]);
  return [taps(mine), taps(theirs)] as const;
};

export async function homeOf(who: Person) {
  const { home } = await who.read();
  assert(home, "no household");
  return home;
}
// What the two share of one kind, without what was removed.
export const sharedOf = async <K extends SharedKind>(who: Person, kind: K) =>
  (await homeOf(who)).shared.filter(
    (s) => s.kind === kind && !s.archived,
  ) as Shared<K>[];
export const dishesOf = (who: Person) => sharedOf(who, "dish");

// A dinner at 19:45 for one portion and a half, and a lunch for two.
export async function sharePorridge(mine: Person, theirs: Person) {
  await mine.send("home", { action: "start" });
  const { code } = await mine.send("home", { action: "invite" });
  await theirs.send("home", { action: "join", code });
  const home = await homeOf(theirs);
  const [me, them] = [home.members[0].id, home.members[1].id];
  const { title, servings, items, steps } = porridge.body;
  const dish = (
    id: string,
    slot: "Dinner" | "Lunch",
    time: string,
    portions: Record<string, number>,
  ): SharedChange => ({
    kind: "dish",
    id,
    archived: false,
    body: {
      day: today,
      time,
      slot,
      title,
      servings,
      items,
      steps,
      link: "",
      note: "",
      portions,
    },
  });
  const dinner = dish("dinner", "Dinner", "19:45", { [me]: 1, [them]: 0.5 });
  const lunch = dish("lunch", "Lunch", "", { [me]: 1, [them]: 1 });
  await mine.send("share", {
    home: home.id,
    rev: home.rev,
    changes: [dinner, lunch],
  });
  await Promise.all([mine.page.reload(), theirs.page.reload()]);
  return { dinner, lunch };
}

// Holds the next matching request of this person until it is let go.
export async function hold(
  { page }: Pick<Person, "page">,
  path: string,
  which: (body: { action?: string }) => boolean = () => true,
) {
  let release = () => {};
  let arrived = () => {};
  const free = new Promise<void>((done) => (release = done));
  const held = new Promise<void>((done) => (arrived = done));
  let taken = false;
  await page.route("**/" + path, async (route) => {
    if (taken || !which(route.request().postDataJSON()))
      return route.continue();
    taken = true;
    arrived();
    await free;
    await route.continue();
  });
  return {
    held,
    release: async () => {
      const answered = page.waitForResponse(
        (r) => taken && r.url().endsWith("/" + path),
      );
      release();
      await answered;
      await page.unroute("**/" + path);
    },
  };
}
