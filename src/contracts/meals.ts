// The meals of a day. An ID stands behind each one, so another name, order or
// time never touches what was planned or logged before.

// The four that existed first. Older records and the app from before only know
// these.
export const slots = ["Breakfast", "Lunch", "Dinner", "Snack"] as const;
type Slot = (typeof slots)[number];
// What every plan and log says about its meal. `slot` is one of the four
// above and stays required, so the app from before still shows it.
// `meal` is only there when `slot` alone does not tell which one is meant.
export type Placed = { slot: Slot; meal?: string };
export type MealType = {
  id: string;
  name: string;
  order: number;
  hidden: boolean;
};

// The ones that everybody starts with, until a household changes them.
export const firstMeals: (MealType & { slot: Slot; time: string })[] = [
  ["breakfast", "Breakfast", "Breakfast", "08:00"] as const,
  ["midday", "Mid-day snack", "Snack", "10:30"] as const,
  ["preworkout", "Pre-workout", "Snack", "12:00"] as const,
  ["lunch", "Lunch", "Lunch", "13:30"] as const,
  ["predinner", "Pre-dinner snack", "Snack", "17:30"] as const,
  ["dinner", "Dinner", "Dinner", "20:00"] as const,
].map(([id, name, slot, time], i) => ({
  ...{ id, name, slot, time },
  order: i + 1,
  hidden: false,
}));

// The meal of a record. An old Snack counts as the mid-day one.
export const mealOf = ({ slot, meal }: Placed) =>
  meal ?? firstMeals.find((m) => m.slot === slot)!.id;
export function placed(id: string): Placed {
  const slot = firstMeals.find((m) => m.id === id)?.slot ?? "Snack";
  return mealOf({ slot }) === id ? { slot } : { slot, meal: id };
}
