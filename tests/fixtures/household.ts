import type { Home, Shared } from "../../src/contracts/household.ts";
import type { FoodItem } from "../../src/contracts/nutrition.ts";

export const week = "2026-12-28";
export const food = (
  name: string,
  quantity: number | null,
  unit: FoodItem["unit"],
  kcal: number | null = null,
): FoodItem => ({
  name,
  quantity,
  unit,
  kcal,
  protein: null,
  carbs: null,
  fat: null,
  fibre: null,
});
export const dish = (
  id: string,
  day: string,
  items: FoodItem[],
  patch: Partial<Shared<"dish">["body"]> = {},
  archived = false,
): Shared<"dish"> => ({
  kind: "dish",
  id,
  archived,
  body: {
    day,
    time: "20:00",
    slot: "Dinner",
    title: id,
    servings: 1,
    items,
    steps: "Cook.",
    link: "",
    note: "",
    portions: { 1: 1, 2: 1 },
    ...patch,
  },
});
export const home = (shared: Shared[], me = 1): Home => ({
  id: 7,
  rev: 1,
  ticks: 0,
  me,
  inviting: false,
  members: [
    { id: 1, name: "asha" },
    { id: 2, name: "ravi" },
  ],
  from: "2026-12-07",
  shared,
});
export const oats = food("Oats", 50, "g", 190);
export const milk = food("Milk", 200, "ml", 124);
