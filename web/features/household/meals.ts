// The shared week worked out from what two people planned. Nothing here reads a
// private record, so the list and the plan are the same for both.
import type {
  Dish,
  Home,
  Shared,
  SharedKind,
} from "../../../src/contracts/household.ts";
import type { FoodItem } from "../../../src/contracts/nutrition.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import { shift } from "../../shared/dates.ts";
import { occurrences, partsOf } from "../../shared/repeats.ts";
import { fitsDay } from "../../shared/vegDays.ts";
import { scale } from "../nutrition/portions.ts";

export const sharedOf = <K extends SharedKind>(home: Home, kind: K) =>
  home.shared.filter((s) => s.kind === kind) as Shared<K>[];
const single = (home: Home) =>
  sharedOf(home, "dish").filter((d) => !d.archived);
type Sharing = Shared<"repeat">;
const dayOf = ({ body }: Sharing, id: string, day: string): Shared<"dish"> => {
  const { from, every, n, days, until, skip, ...dish } = body;
  return { kind: "dish", id, archived: false, body: { ...dish, day } };
};
const comingBack = (home: Home, from: string, to: string) =>
  occurrences(sharedOf(home, "repeat"), sharedOf(home, "dish"), from, to).map(
    ({ repeat, id, date }) => dayOf(repeat, id, date),
  );
// What is planned on these days, with each day of the repeats.
export const inDays = (home: Home, from: string, to = from) => [
  ...single(home).filter((d) => d.body.day >= from && d.body.day <= to),
  ...comingBack(home, from, to).filter(({ body: b }) =>
    fitsDay(home, b, b.day),
  ),
];
// What a vegetarian day leaves out.
export const skipped = (home: Home, from: string, to = from) =>
  comingBack(home, from, to).filter(({ body: b }) => !fitsDay(home, b, b.day));
export const inWeek = (home: Home, week: string) =>
  inDays(home, week, shift(week, 6));
// One planned dish, also when it is only a day of a repeat.
export function dishOf(home: Home, id: string): Shared<"dish"> | undefined {
  const saved = sharedOf(home, "dish").find((d) => d.id === id);
  const date = partsOf(id)?.[1];
  return (
    saved ?? (date ? inDays(home, date).find((d) => d.id === id) : undefined)
  );
}
export const repeatOf = (home: Home, id: string) =>
  sharedOf(home, "repeat").find((r) => r.id === partsOf(id)?.[0]);

export const portionOf = (dish: Pick<Dish, "portions">, member: number) =>
  dish.portions[member] ?? 0;
// Only people who are still in the household.
export const portionsFor = (dish: Pick<Dish, "portions">, home: Home) =>
  home.members.reduce((sum, m) => sum + portionOf(dish, m.id), 0);
// What goes in the pot for everyone together.
export const cooked = (dish: Omit<Dish, "day">, home: Home): FoodItem[] =>
  scale(dish.items, portionsFor(dish, home) / dish.servings);

// The owner's portion of each shared meal, in the form their own plan has. With
// days also what repeats on them.
export const mealsFor = (
  home: Home | null,
  from = "",
  to = from,
): Rec<"meal">[] =>
  home
    ? (from ? inDays(home, from, to) : single(home))
        .filter((d) => portionOf(d.body, home.me) > 0)
        .map(({ id, body: b }) => {
          const portions = portionOf(b, home.me);
          return {
            kind: "meal",
            id,
            parent: null,
            archived: false,
            body: {
              day: b.day,
              time: b.time,
              slot: b.slot,
              ...(b.meal && { meal: b.meal }),
              ...(b.veg !== undefined && { veg: b.veg }),
              title: b.title,
              portions,
              items: scale(b.items, portions / b.servings).map((i) => ({
                ...i,
                portioned: true as const,
              })),
              steps: b.steps,
              note: b.note,
              origin: "recipe",
            },
          };
        })
    : [];
