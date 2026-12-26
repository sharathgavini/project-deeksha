import type { FoodItem } from "../../src/contracts/nutrition.ts";
import type { Rec } from "../../src/contracts/records.ts";

export const today = "2026-12-26";
export const make = <K extends Rec["kind"]>(
  kind: K,
  id: string,
  body: Rec<K>["body"],
  parent: string | null = null,
) => ({ kind, id, parent, archived: false, body }) as Rec<K>;
export const unknown = {
  kcal: null,
  protein: null,
  carbs: null,
  fat: null,
  fibre: null,
};
export const food = (
  name: string,
  patch: Partial<FoodItem> = {},
): FoodItem => ({
  name,
  quantity: null,
  unit: "g",
  ...unknown,
  ...patch,
});
export const oats = food("Rolled oats", {
  quantity: 50,
  kcal: 190,
  protein: 6.5,
  carbs: 33,
  fat: 3.5,
  fibre: 5,
});
export const milk = food("Milk", {
  quantity: 200,
  unit: "ml",
  kcal: 124,
  protein: 6.4,
  carbs: 9.6,
  fat: 6.2,
  fibre: 0,
});
export const cinnamon = food("Cinnamon");
export const porridge = make("recipe", "porridge", {
  title: "Porridge",
  servings: 1,
  prep: 2,
  cook: 8,
  items: [oats, milk, cinnamon],
  steps: "Simmer for eight minutes.",
  diet: "Vegetarian",
  storage: "Keeps for a day in the fridge.",
  link: "",
  clip: "",
});
export const meal = (id: string, items: FoodItem[], patch = {}) =>
  make(
    "meal",
    id,
    {
      day: today,
      time: "07:45",
      slot: "Breakfast",
      title: "Porridge",
      portions: 1,
      items,
      steps: porridge.body.steps,
      note: "",
      ...patch,
    },
    "porridge",
  );
export const eaten = (
  id: string,
  items: any[],
  parent: string | null,
  patch = {},
) =>
  make(
    "food",
    id,
    {
      day: today,
      time: "08:00",
      slot: "Breakfast",
      title: "Porridge",
      portions: 1,
      items,
      note: "",
      ...patch,
    },
    parent,
  );
export const drink = (id: string, patch = {}) =>
  make("drink", id, {
    day: today,
    time: "",
    title: "Water",
    ml: null,
    sodium: null,
    potassium: null,
    magnesium: null,
    note: "",
    ...patch,
  });
