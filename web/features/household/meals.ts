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
import { scale } from "../nutrition/portions.ts";

export const sharedOf = <K extends SharedKind>(home: Home, kind: K) =>
  home.shared.filter((s) => s.kind === kind) as Shared<K>[];
// The household with these in place of what they had before.
export function withShared(home: Home, changes: Shared[]): Home {
  const key = (s: Shared) => s.kind + "/" + s.id;
  const next = new Map(
    changes.map((c) => [key(c), { ...c, author: home.me } as Shared]),
  );
  const kept = home.shared.map((old) => {
    const changed = next.get(key(old));
    next.delete(key(old));
    return changed ?? old;
  });
  return { ...home, shared: [...kept, ...next.values()] };
}

export const savedOf = (home: Home | null, { kind, id }: Shared) =>
  home?.shared.find((s) => s.kind === kind && s.id === id);
export const planned = (home: Home) =>
  sharedOf(home, "dish").filter((d) => !d.archived);
export const inWeek = (home: Home, week: string) =>
  planned(home).filter(
    (d) => d.body.day >= week && d.body.day < shift(week, 7),
  );

export const portionOf = (dish: Pick<Dish, "portions">, member: number) =>
  dish.portions[member] ?? 0;
// Only people who are still in the household.
export const portionsFor = (dish: Pick<Dish, "portions">, home: Home) =>
  home.members.reduce((sum, m) => sum + portionOf(dish, m.id), 0);
// What goes in the pot for everyone together.
export const cooked = (dish: Omit<Dish, "day">, home: Home): FoodItem[] =>
  scale(dish.items, portionsFor(dish, home) / dish.servings);

// The owner's portion of each shared meal, in the form their own plan has.
export const mealsFor = (home: Home | null): Rec<"meal">[] =>
  home
    ? planned(home)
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
