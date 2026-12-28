import type {
  Dish,
  Home,
  Shared,
  SharedBodies,
} from "../../../src/contracts/household.ts";
import { mealOf } from "../../../src/contracts/meals.ts";
import { daysBetween, shift } from "../../shared/dates.ts";
import { inWeek, planned, sharedOf } from "./meals.ts";

export type Fill = { add: Shared<"dish">[]; taken: number; past: number };
// Adds dishes to days from today on, where that meal is still free.
function fill(home: Home, dishes: Dish[], today: string): Fill {
  const place = (d: Dish) => d.day + mealOf(d);
  const used = new Set(planned(home).map((d) => place(d.body)));
  const ahead = dishes.filter((d) => d.day >= today);
  const add = ahead.filter((d) => !used.has(place(d)));
  return {
    add: add.map((body) => ({
      kind: "dish",
      id: crypto.randomUUID(),
      archived: false,
      body,
    })),
    taken: ahead.length - add.length,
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
    inWeek(home, from).map((d) => ({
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
      dishes: planned(home)
        .filter(({ body: b }) => b.day >= start && b.day < shift(start, days))
        .map(({ body: { day, ...rest } }) => ({
          ...rest,
          offset: daysBetween(start, day),
        })),
    },
  };
}
