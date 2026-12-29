import type { Rec } from "../../src/contracts/records.ts";
const safe = { parent: null, archived: false };
export const source: Rec[] = [
  {
    ...safe,
    kind: "library",
    id: "press-gym",
    body: {
      title: "CHEST PRESS",
      category: "Gym",
      amount: "",
      instructions: "Existing instructions",
      minutes: null,
      link: "",
    },
  },
  {
    ...safe,
    kind: "library",
    id: "a",
    body: {
      title: "Raise",
      amount: "",
      minutes: null,
      instructions: "Prescribed",
      link: "",
      category: "Rehab",
    },
  },
  {
    ...safe,
    kind: "routine",
    id: "b",
    body: {
      title: "Prescribed",
      area: "Health",
      objective: "",
      steps: [{ item: "a", amount: "3 x 5", minutes: null }],
    },
  },
  {
    ...safe,
    kind: "recipe",
    id: "c",
    body: {
      title: "Oats",
      servings: 2,
      prep: null,
      cook: null,
      items: [
        {
          name: "Oats",
          quantity: 100,
          unit: "g",
          kcal: 400,
          fat: null,
          protein: null,
          fibre: null,
          carbs: null,
        },
      ],
      steps: "Boil",
      diet: "",
      storage: "",
      link: "",
      clip: "",
    },
  },
];
