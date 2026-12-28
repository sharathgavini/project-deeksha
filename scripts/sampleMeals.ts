// Made-up meals for trying Meals out: every kind of repeat, a meal for one
// person, a dinner of several dishes, something to buy, vegetarian days and logged food with a placeholder as photo. All of it says
// "Sample". Used by scripts/fill.ts.
import type { Home, Shared, SharedChange } from "../src/contracts/household.ts";
import { placed } from "../src/contracts/meals.ts";
import type { FoodItem } from "../src/contracts/nutrition.ts";
import type { Rec } from "../src/contracts/records.ts";
import type { Repeating } from "../src/contracts/repeats.ts";
import { shift } from "../web/shared/dates.ts";
import { lastOf, weekdayOf } from "../web/shared/repeats.ts";
import { chosenFrom, vegDaysOf, vegWeekdays } from "../web/shared/vegDays.ts";

const food = (
  name: string,
  quantity: number,
  unit: FoodItem["unit"],
  kcal: number,
  protein: number,
): FoodItem => ({
  ...{ name, quantity, unit, kcal, protein },
  ...{ carbs: null, fat: null, fibre: null },
});
const start = "fill-meals-";
// An ID holds the day it was added on. What has begun cannot be changed any
// more, so adding it again later needs another one.
const idOf = (name: string, day: string) =>
  start + name + "-" + day.replaceAll("-", "");
const nameIn = (id: string) => id.slice(start.length, -9);
const text = { steps: "", link: "", note: "Made up, to try Meals." };

function shared(home: Home, today: string): SharedChange[] {
  const portions = Object.fromEntries(home.members.map((m) => [m.id, 1]));
  const base = (title: string, meal: string, items: FoodItem[] = []) => ({
    ...{ time: "", ...placed(meal), title: "Sample: " + title },
    ...{ servings: 1, items, ...text, portions },
  });
  const every = (
    name: string,
    dish: ReturnType<typeof base> & { veg?: boolean },
    rule: Partial<Repeating>,
    times = 0,
  ): SharedChange => {
    const all: Repeating = {
      ...{ from: today, every: "day", n: 1, days: [], until: "", skip: [] },
      ...rule,
    };
    const until = times ? lastOf(all, times) : all.until;
    return {
      ...{ kind: "repeat", id: idOf(name, today), archived: false },
      body: { ...dish, ...all, until },
    };
  };
  const once = (
    name: string,
    days: number,
    dish: ReturnType<typeof base> & { veg?: boolean },
  ): SharedChange => ({
    ...{ kind: "dish", id: idOf(name, today), archived: false },
    body: { ...dish, day: shift(today, days) },
  });
  const veg = { veg: true };
  // From today on, the first day that is not vegetarian.
  const meatDay = [0, 1, 2].find(
    (n) => !vegetarian.includes(weekdayOf(shift(today, n))),
  )!;
  return [
    every(
      "daily",
      {
        ...base("oats with milk", "breakfast", [
          food("Oats", 50, "g", 190, 6),
          food("Milk", 200, "ml", 124, 6),
        ]),
        ...veg,
      },
      {},
    ),
    // Not marked, so vegetarian days leave it out.
    every("other", base("egg curry", "dinner"), { n: 2 }),
    every("third", { ...base("nuts", "midday"), ...veg }, { n: 3 }),
    every(
      "weekdays",
      { ...base("banana", "preworkout"), ...veg },
      { every: "week", days: [1, 3, 5] },
    ),
    every(
      "weekly",
      {
        ...base("rajma rice", "lunch", [food("Rajma", 80, "g", 266, 19)]),
        ...veg,
      },
      { every: "week", days: [6], until: shift(today, 60) },
    ),
    every(
      "fortnight",
      { ...base("dosa", "lunch"), ...veg },
      { every: "week", n: 2, days: [5] },
      6,
    ),
    every(
      "monthly",
      { ...base("pizza evening", "dinner"), veg: false },
      { every: "month" },
    ),
    once("name-only", 0, { ...base("curd rice", "lunch"), ...veg }),
    // One dinner of several dishes.
    ...(
      [
        ["rice", [food("Rice", 75, "g", 270, 5)]],
        ["lentil soup", [food("Lentils", 50, "g", 175, 12)]],
        ["tomato chutney", [food("Tomato", 2, "piece", 44, 2)]],
      ] as const
    ).map(([title, items]) =>
      once(title.replace(" ", "-"), 0, {
        ...base(title, "dinner", [...items]),
        ...veg,
      }),
    ),
    // Something to buy that morning, and something for the whole week.
    once("grill", meatDay, {
      ...base("chicken grill", "lunch", [
        food("Chicken", 200, "g", 330, 62),
        food("Lemon", 1, "piece", 17, 1),
      ]),
      veg: false,
    }),
    once("eggs", meatDay, {
      ...base("boiled eggs", "breakfast", [food("Eggs", 2, "piece", 156, 13)]),
      veg: false,
    }),
    once("cooked", 1, {
      ...base("paneer bhurji", "predinner", [
        food("Paneer", 100, "g", 296, 19),
        food("Onion", 1, "piece", 44, 1),
      ]),
      ...veg,
    }),
  ];
}
const running = (s: Shared, today: string) =>
  !s.archived &&
  (s.kind === "repeat"
    ? !s.body.until || s.body.until >= today
    : s.kind === "dish" && s.body.day >= today);
const mine = (home: Home) =>
  home.shared.filter(
    (s) => (s.kind === "repeat" || s.kind === "dish") && s.id.startsWith(start),
  );
// Monday and Saturday, unless this person has chosen already.
const vegetarian = [0, 5];
const daysRow = (home: Home, days: number[], today: string): SharedChange => ({
  ...{ kind: "vegDays", id: String(home.me), archived: false },
  body: {
    sets: chosenFrom(vegDaysOf(home, home.me)?.body.sets ?? [], days, today),
  },
});

export function sharedMeals(home: Home, today: string): SharedChange[] {
  const there = new Set(
    mine(home)
      .filter((s) => running(s, today))
      .map((s) => nameIn(s.id)),
  );
  // Single dishes that are over do not come again beside running repeats.
  const added = shared(home, today).filter(
    (s) => !there.has(nameIn(s.id)) && (s.kind === "repeat" || !there.size),
  );
  return vegWeekdays(home, home.me, today).length
    ? added
    : [...added, daysRow(home, vegetarian, today)];
}
// Days that are over stay as they were.
export function sharedMealsRemoval(home: Home, today: string): SharedChange[] {
  const gone = mine(home)
    .filter((s) => running(s, today))
    .map(({ author: _, ...s }): SharedChange => {
      if (s.kind !== "repeat" || s.body.from >= today)
        return { ...s, archived: true } as SharedChange;
      return { ...s, body: { ...s.body, until: shift(today, -1) } };
    });
  const chosen = String(vegWeekdays(home, home.me, today));
  return chosen === String(vegetarian)
    ? [...gone, daysRow(home, [], today)]
    : gone;
}

// Only for this person. `photo` makes an ID for a picture.
export function privateMeals(
  records: Rec[],
  today: string,
  photo: () => string,
): Rec[] {
  const live = (r: Rec) => !r.archived && r.id.startsWith(start);
  if (records.some(live)) return [];
  const base = (title: string, meal: string) => ({
    ...{ time: "", ...placed(meal), title: "Sample: " + title },
    ...{ portions: 1, items: [], note: text.note },
  });
  const row = { parent: null, archived: false };
  return [
    {
      ...{ kind: "meal", id: start + "own", ...row },
      body: {
        ...base("protein shake, just me", "preworkout"),
        day: today,
        steps: "",
      },
    },
    {
      ...{ kind: "mealRepeat", id: start + "own-daily", ...row },
      body: {
        ...{ ...base("green tea, just me", "midday"), steps: "", veg: true },
        ...{ from: today, every: "day", n: 1, days: [], until: "", skip: [] },
      },
    },
    ...(
      [
        ["thali", "lunch", 1],
        ["street food", "predinner", 3],
        ["birthday dinner", "dinner", 8],
        ["hotel breakfast", "breakfast", 15],
      ] as const
    ).map(([title, meal, ago], n): Rec => ({
      ...{ kind: "food", id: start + "log-" + n, ...row },
      body: {
        ...base(title, meal),
        ...{ day: shift(today, -ago), origin: "typed", photo: photo() },
      },
    })),
  ];
}
export const privateMealsRemoval = (records: Rec[]): Rec[] =>
  records
    .filter((r) => !r.archived && r.id.startsWith(start))
    .map((r): Rec => {
      if (r.kind !== "food") return { ...r, archived: true };
      // Its picture goes with it.
      const { photo: _, ...body } = r.body;
      return { ...r, archived: true, body };
    });
