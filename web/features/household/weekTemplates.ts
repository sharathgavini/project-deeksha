import type {
  Dish,
  Home,
  Shared,
  SharedBodies,
} from "../../../src/contracts/household.ts";
import { mealOf } from "../../../src/contracts/meals.ts";
import { daysBetween, shift } from "../../shared/dates.ts";
import { fitsDay } from "../../shared/vegDays.ts";
import { inDays, sharedOf } from "./meals.ts";

export type Fill = {
  add: Shared<"dish">[];
  taken: number;
  past: number;
  meat: number;
};
// Adds dishes to days from today on, where that meal is still free.
function fill(home: Home, dishes: Dish[], today: string): Fill {
  const place = (d: Dish) => d.day + mealOf(d);
  const ahead = dishes.filter((d) => d.day >= today);
  const days = ahead.map((d) => d.day).sort();
  const used = new Set(
    (days.length ? inDays(home, days[0], days.at(-1)) : []).map((d) =>
      place(d.body),
    ),
  );
  const free = ahead.filter((d) => !used.has(place(d)));
  // Unmarked ones too, so that a vegetarian day stays one.
  const add = free.filter((d) => fitsDay(home, d, d.day));
  return {
    add: add.map((body) => ({
      kind: "dish",
      id: crypto.randomUUID(),
      archived: false,
      body,
    })),
    taken: ahead.length - free.length,
    meat: free.length - add.length,
    past: dishes.length - ahead.length,
  };
}
export const copyWeek = (
  home: Home,
  from: string,
  to: string,
  today: string,
): Fill => {
  const days = daysBetween(from, to);
  return fill(
    home,
    // Repeats go on by themselves.
    sharedOf(home, "dish")
      .filter(
        ({ archived, body: b }) =>
          !archived && b.day >= from && b.day < shift(from, 7),
      )
      .map((d) => ({
        ...d.body,
        day: shift(d.body.day, days),
      })),
    today,
  );
};
export const fillFrom = (
  home: Home,
  template: SharedBodies["template"],
  start: string,
  today: string,
): Fill =>
  fill(
    home,
    template.dishes.map(({ offset, ...d }) => ({
      ...d,
      day: shift(start, offset),
    })),
    today,
  );
// A template of the same name is replaced, which is how one is edited.
export function templateOf(
  home: Home,
  start: string,
  days: 1 | 7,
  title: string,
): Shared<"template"> {
  const same = sharedOf(home, "template").find(
    (t) =>
      !t.archived && t.body.title.toLowerCase() === title.trim().toLowerCase(),
  );
  return {
    kind: "template",
    id: same?.id ?? crypto.randomUUID(),
    archived: false,
    body: {
      title: title.trim(),
      days,
      dishes: inDays(home, start, shift(start, days - 1)).map(
        ({ body: { day, ...rest } }) => ({
          ...rest,
          offset: daysBetween(start, day),
        }),
      ),
    },
  };
}
