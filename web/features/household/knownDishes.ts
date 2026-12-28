// Dishes to pick again: planned or logged before, and the recipes of this person.
import type { Dish } from "../../../src/contracts/household.ts";
import type { Eaten, FoodItem } from "../../../src/contracts/nutrition.ts";
import { usePlannedDishes } from "../../shared/history.ts";
import { nameKey } from "../../shared/ingredients.ts";
import { active, children, type Track } from "../../shared/records.ts";
import { sharedOf } from "./meals.ts";

export type Before = Pick<
  Dish,
  "title" | "servings" | "items" | "steps" | "link"
> & {
  portions?: Dish["portions"];
  veg?: boolean;
};
export type Known = { id: string; body: Before };

// What only this person planned or ate. Its amounts are for all its portions.
export const forMe = <
  P extends { portions: number; items: Eaten[]; steps?: string },
>(
  m: P,
  me: number,
) => {
  const portions: Record<string, number> = { [me]: m.portions };
  return {
    ...(m as Omit<P, "portions">),
    ...{ steps: m.steps ?? "", servings: m.portions, link: "", portions },
    items: m.items.map(({ instead, portioned, ...i }): FoodItem => i),
  };
};

export function useKnownDishes({
  home,
  records,
}: Pick<Track, "home" | "records">) {
  const all = usePlannedDishes();
  const me = home?.me ?? 0;
  // The latest last. Both can use the dishes of the other. What only this person
  // had is offered to nobody else.
  const before = new Map<string, Before>();
  for (const body of [
    // A log of a plan holds nothing that the plan does not have.
    ...children(records, "food")
      .filter((f) => active(f) && f.body.origin !== "plan" && !f.parent)
      .map((f) => forMe(f.body, me)),
    ...children(records, "meal")
      .filter(active)
      .map((m) => forMe(m.body, me)),
    ...children(records, "mealRepeat").map((m) => forMe(m.body, me)),
    ...(home ? sharedOf(home, "repeat") : []).map((r) => r.body),
    ...(all.dishes ?? (home ? sharedOf(home, "dish") : [])).map((d) => d.body),
  ]) {
    const name = nameKey(body.title);
    before.delete(name);
    before.set(name, body);
  }
  const own = children(records, "recipe")
    .filter(active)
    .map((r): Known => ({ id: "r" + r.id, body: r.body }));
  const recipes = new Set(own.map((r) => nameKey(r.body.title)));
  const earlier = [...before]
    .filter(([name]) => !recipes.has(name))
    .map(([name, body]): Known => ({ id: "d" + name, body }))
    .reverse();
  return { all, before, earlier, own };
}
export type KnownDishes = ReturnType<typeof useKnownDishes>;
