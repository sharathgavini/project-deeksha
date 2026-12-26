import type { Home, SharedBodies } from "../../../src/contracts/household.ts";
import type { FoodItem } from "../../../src/contracts/nutrition.ts";
import { amountText } from "../nutrition/portions.ts";
import { cooked, inWeek, portionsFor } from "./meals.ts";

// Units that convert exactly. A cup or a piece differs by food and by kitchen,
// so those only add up with themselves.
const sizes: Partial<Record<FoodItem["unit"], [FoodItem["unit"], number]>> = {
  kg: ["g", 1000],
  L: ["ml", 1000],
  tbsp: ["tsp", 3],
};
export type Line = {
  key: string;
  name: string;
  // The base unit the quantity is in.
  unit: FoodItem["unit"];
  quantity: number | null;
  // How many entries gave no quantity.
  unknown: number;
  dishes: string[];
};
export function groceries(home: Home, week: string): Line[] {
  const lines = new Map<string, Line>();
  for (const { body } of inWeek(home, week)) {
    if (!portionsFor(body, home)) continue;
    for (const item of cooked(body, home)) {
      const [unit, size] = sizes[item.unit] ?? [item.unit, 1];
      const name = item.name.trim().replace(/\s+/g, " ");
      const key = unit + "|" + name.toLowerCase();
      const line = lines.get(key) ?? {
        key,
        name,
        unit,
        quantity: null,
        unknown: 0,
        dishes: [],
      };
      if (item.quantity === null) line.unknown++;
      else
        line.quantity = Number(
          ((line.quantity ?? 0) + item.quantity * size).toPrecision(10),
        );
      if (!line.dishes.includes(body.title)) line.dishes.push(body.title);
      lines.set(key, line);
    }
  }
  return [...lines.values()].sort((a, b) =>
    a.name.toLowerCase().localeCompare(b.name.toLowerCase()),
  );
}
const inUnits = (quantity: number, base: FoodItem["unit"]) => {
  const [unit, [, size]] = Object.entries(sizes).find(
    ([, [small, size]]) => small === base && quantity >= size,
  ) ?? [base, [base, 1]];
  return amountText({
    quantity: quantity / size,
    unit: unit as FoodItem["unit"],
  });
};
export const needText = ({
  quantity,
  unit,
  unknown,
}: Pick<Line, "quantity" | "unit" | "unknown">) =>
  quantity === null
    ? "No quantity given"
    : inUnits(quantity, unit) +
      (unknown ? ", and more without a quantity" : "");

type Tick = SharedBodies["tick"];
// A line stays ticked until more is needed than was bought.
export const covered = (line: Line, tick?: Tick) =>
  !!tick?.done &&
  (line.quantity ?? 0) <= (tick.quantity ?? 0) + 1e-6 &&
  line.unknown <= tick.unknown;
export const tickId = (week: string, line: Line) => week + "|" + line.key;
