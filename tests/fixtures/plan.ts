import type { Item } from "../../src/contracts/plan.ts";
import type { Rec } from "../../src/contracts/records.ts";

export const block = (
  id: string,
  title: string,
  date: string,
  time: string,
  more: Partial<Item> = {},
): Item => ({
  id,
  title,
  area: "Health",
  date,
  time,
  status: "Pending",
  note: "",
  kind: "block",
  timing: { minutes: 45 },
  ...more,
});

// Blank means unknown, except where a value is given.
const food = (
  name: string,
  quantity: number,
  unit: "g" | "ml",
  [kcal, protein, carbs, fat, fibre]: (number | null)[],
) => ({ name, quantity, unit, kcal, protein, carbs, fat, fibre });
// One portion is 314 kcal, and the fibre of its milk is unknown.
export const porridge: Rec<"recipe"> = {
  kind: "recipe",
  id: "recipe-porridge",
  parent: null,
  archived: false,
  body: {
    title: "Test porridge",
    servings: 1,
    prep: null,
    cook: null,
    items: [
      food("Oats", 80, "g", [190, 6.5, 33, 3.5, 5]),
      food("Milk", 200, "ml", [124, 6.4, 9.6, 0, null]),
    ],
    steps: "Simmer gently.",
    diet: "",
    storage: "",
    link: "",
    clip: "",
  },
};
// One portion eaten of the shared dinner.
export const porridgeLog = (day: string): Rec<"food"> => ({
  kind: "food",
  id: "eaten",
  parent: null,
  archived: false,
  body: {
    day,
    time: "20:00",
    slot: "Dinner",
    title: porridge.body.title,
    portions: 1,
    items: porridge.body.items,
    note: "",
    origin: "plan",
    dish: "dinner",
  },
});

// A drink, a supplement and a target, none of which a partner may see.
export const extras = (day: string): Rec[] => [
  {
    kind: "drink",
    id: "extra-water",
    parent: null,
    archived: false,
    body: {
      day,
      time: "07:00",
      title: "Water",
      ml: 500,
      sodium: 300,
      potassium: null,
      magnesium: null,
      note: "",
    },
  },
  {
    kind: "supplement",
    id: "extra-vitamin",
    parent: null,
    archived: false,
    body: {
      day,
      time: "07:00",
      title: "Vitamin D3",
      quantity: 2,
      unit: "tablet",
      note: "",
    },
  },
  {
    kind: "intake",
    id: "intake-" + day,
    parent: null,
    archived: false,
    body: {
      from: day,
      kcal: 2100,
      protein: null,
      carbs: null,
      fat: null,
      fibre: null,
      water: 2500,
      note: "",
    },
  },
];
