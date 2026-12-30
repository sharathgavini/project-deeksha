// Recipes, meals, drinks, supplements and daily targets.
import {
  type Check,
  orNull,
  plain,
  upTo,
  named,
  above,
  oneOf,
  day,
  orBlank,
  clock,
  listOf,
  listOrNone,
  withOptional,
  long,
  type Checks,
  shape,
  minutes,
  line,
  web,
  id,
  some,
  yesNo,
} from "./checks.ts";
import { gotMap, whenMap, type Got, type Whens } from "./buying.ts";
import { demo } from "./exercises.ts";
import { photoId } from "./photos.ts";
import { slots, type Placed } from "./meals.ts";
import { repeating, validRepeating, type Repeating } from "./repeats.ts";

export const nutrients = ["kcal", "protein", "carbs", "fat", "fibre"] as const;
export type Nutrient = (typeof nutrients)[number];
// Calories in kcal and the rest in grams, as entered. Null means unknown.
type Nutrition = Record<Nutrient, number | null>;
export const foodUnits = [
  "g",
  "kg",
  "ml",
  "L",
  "tsp",
  "tbsp",
  "cup",
  "piece",
  "slice",
  "serving",
] as const;
export const doseUnits = [
  "tablet",
  "capsule",
  "sachet",
  "syrup",
  "scoop",
  "drop",
  "g",
  "mg",
  "mcg",
  "IU",
  "ml",
] as const;
export const suppKinds = ["supplement", "medicine"] as const;
export type SuppKind = (typeof suppKinds)[number];
// An ingredient or a food. The nutrition is for the whole quantity given.
export type FoodItem = Nutrition & {
  name: string;
  quantity: number | null;
  unit: (typeof foodUnits)[number];
};
export type Eaten = FoodItem & {
  // What the recipe or plan had here.
  instead?: string;
  // Came from the recipe or plan, so another portion scales it. Without it the
  // amount was entered by hand and stays as entered.
  portioned?: true;
};
type Meal = Placed & {
  day: string;
  time: string;
  title: string;
  portions: number;
  // For all the portions together. A copy, so later edits never reach it. None
  // when only the name is known, which is not the same as nothing eaten.
  items: Eaten[];
  note: string;
  // Where it started, kept even when none of that food is left. Absent only on
  // records saved before it was written down.
  origin?: "recipe" | "plan" | "typed";
  // The shared household meal this logs, or the day of a repeat. Only a pointer
  // for the owner. The food itself is copied, so the log outlives the household.
  dish?: string;
};
export const nutrition = Object.fromEntries(
  nutrients.map((n) => [n, orNull(upTo(100000))]),
) as Record<Nutrient, Check>;
export const foodItem = {
  name: named,
  quantity: orNull(above(100000)),
  unit: oneOf(foodUnits),
  ...nutrition,
};
const planFields = {
  time: orBlank(clock),
  slot: oneOf(slots),
  title: named,
  portions: above(100),
  items: listOrNone(
    withOptional<Eaten>(foodItem, {
      instead: named,
      portioned: (v) => v === true,
    }),
  ),
  note: long,
};
const mealFields = { ...planFields, day };

export type NutritionBodies = {
  // The items make this many servings.
  recipe: {
    title: string;
    servings: number;
    prep: number | null;
    cook: number | null;
    items: FoodItem[];
    steps: string;
    diet: string;
    storage: string;
    link: string;
    clip: `file:${string}` | "";
    // No eggs, meat or fish. Absent means that nobody said.
    veg?: boolean;
  };
  // What is planned, and separately what was eaten. A plan can come from a
  // recipe and a log can come from a plan.
  meal: Omit<Meal, "origin" | "dish"> & {
    steps: string;
    origin?: "recipe" | "typed";
    veg?: boolean;
  };
  // Such a plan that comes back. A day of it that was changed or taken out is a
  // meal of its own.
  mealRepeat: Omit<NutritionBodies["meal"], "day"> & Repeating;
  // `photo` is the ID of its picture. One that was lost leaves the log as it is.
  food: Meal & { photo?: string };
  // Electrolytes in mg. A capsule on its own has no volume.
  drink: {
    day: string;
    time: string;
    title: string;
    ml: number | null;
    sodium: number | null;
    potassium: number | null;
    magnesium: number | null;
    note: string;
  };
  supplement: {
    day: string;
    time: string;
    title: string;
    quantity: number | null;
    unit: (typeof doseUnits)[number];
    kind?: SuppKind;
    note: string;
  };
  // Daily targets from a day on, with water in ml.
  intake: Nutrition & { from: string; water: number | null; note: string };
  // When this person has each meal, by its ID. One record for the account.
  mealTimes: { times: Record<string, string> };
  // The same for the meals of only this person, which nobody else may learn
  // about, and what was bought for them. One record for the account.
  buying: { when: Whens; got: Got };
};
export const nutritionChecks: Checks<NutritionBodies> = {
  recipe: withOptional<NutritionBodies["recipe"]>(
    {
      title: named,
      servings: above(100),
      prep: orNull(minutes),
      cook: orNull(minutes),
      items: listOf(shape<FoodItem>(foodItem)),
      steps: long,
      diet: line,
      storage: long,
      link: orBlank(web),
      clip: (v) => demo(v) && !v.startsWith("move:"),
    },
    { veg: yesNo },
  ),
  meal: withOptional<NutritionBodies["meal"]>(
    { ...mealFields, steps: long },
    { origin: oneOf(["recipe", "typed"]), meal: id, veg: yesNo },
  ),
  mealRepeat: (v) =>
    withOptional<NutritionBodies["mealRepeat"]>(
      { ...planFields, ...repeating, steps: long },
      { origin: oneOf(["recipe", "typed"]), meal: id, veg: yesNo },
    )(v) && validRepeating(v),
  food: withOptional<NutritionBodies["food"]>(mealFields, {
    origin: oneOf(["recipe", "plan", "typed"]),
    dish: id,
    meal: id,
    photo: photoId,
  }),
  drink: (v) =>
    shape<NutritionBodies["drink"]>({
      day,
      time: orBlank(clock),
      title: named,
      ml: orNull(above(20000)),
      sodium: orNull(upTo(100000)),
      potassium: orNull(upTo(100000)),
      magnesium: orNull(upTo(100000)),
      note: long,
    })(v) && some("ml", "sodium", "potassium", "magnesium")(v),
  supplement: withOptional<NutritionBodies["supplement"]>(
    {
      day,
      time: orBlank(clock),
      title: named,
      quantity: orNull(above(1000000)),
      unit: oneOf(doseUnits),
      note: long,
    },
    { kind: oneOf(suppKinds) },
  ),
  intake: (v) =>
    shape<NutritionBodies["intake"]>({
      from: day,
      ...nutrition,
      water: orNull(above(20000)),
      note: long,
    })(v) && some(...nutrients, "water")(v),
  buying: shape<NutritionBodies["buying"]>({ when: whenMap, got: gotMap }),
  mealTimes: shape<NutritionBodies["mealTimes"]>({
    times: (v) =>
      plain(v) &&
      Object.keys(v).length <= 50 &&
      Object.entries(v).every(([key, time]) => id(key) && orBlank(clock)(time)),
  }),
};
