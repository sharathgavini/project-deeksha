// Food figures. Everything here is worked out from what was entered. A missing
// value stays null and is counted as missing, never as zero.
import {
  nutrients,
  type Eaten,
  type FoodItem,
  type Nutrient,
} from "../../../src/contracts/nutrition.ts";
import type { Bodies, Rec } from "../../../src/contracts/records.ts";
import { active, children } from "../../shared/records.ts";
import { round, withUnit } from "./portions.ts";

export const nutrientNames: Record<Nutrient, string> = {
  kcal: "Calories",
  protein: "Protein",
  carbs: "Carbohydrates",
  fat: "Fat",
  fibre: "Fibre",
};

// What is known, and how many entries lack the figure.
export type Sum = { value: number | null; missing: number };
const sum = (values: (number | null)[]): Sum => {
  const known = values.filter((v) => v !== null);
  return {
    value: known.length
      ? round(
          known.reduce((a, b) => a + b, 0),
          3,
        )
      : null,
    missing: values.length - known.length,
  };
};
export type Total = Record<Nutrient, Sum>;
export const total = (items: FoodItem[]) =>
  Object.fromEntries(
    nutrients.map((n) => [n, sum(items.map((i) => i[n]))]),
  ) as Total;
// What several meals or logs hold together. One without any food listed has
// unknown figures, so the sum is never complete with it.
const unknown = Object.fromEntries(nutrients.map((n) => [n, null]));
export const totalOf = (list: { items: Eaten[] }[]) =>
  total(
    list.flatMap(({ items }) =>
      items.length ? items : [unknown as unknown as FoodItem],
    ),
  );
export const valueText = (nutrient: Nutrient, value: number | null) =>
  value === null
    ? "Unknown"
    : nutrient === "kcal"
      ? Math.round(value) + " kcal"
      : round(value, 1) + " g";
// Null unless both are complete, since a partial total says nothing here.
export const compare = (a: Sum, b: Sum) =>
  a.value === null || b.value === null || a.missing || b.missing
    ? null
    : round(a.value - b.value, 1);

export const targetOn = (records: Rec[], day: string) =>
  children(records, "intake")
    .filter((r) => active(r) && r.body.from <= day)
    .reduce<Rec<"intake"> | undefined>(
      (last, r) => (last && last.body.from > r.body.from ? last : r),
      undefined,
    );

type Dated = "meal" | "food" | "drink" | "supplement";
export const onDay = <K extends Dated>(records: Rec[], kind: K, day: string) =>
  (children(records, kind) as Rec<Dated>[])
    .filter((r) => active(r) && r.body.day === day)
    // Without a time, after those with one.
    .sort((a, b) =>
      (a.body.time || "~").localeCompare(b.body.time || "~"),
    ) as Rec<K>[];
// What was eaten of a planned meal, whether it is private or shared. Either
// person can move a shared meal, so only logs of the day it is on now count.
export const logsOf = (records: Rec[], meal: string, day: string) =>
  children(records, "food").filter(
    (r) =>
      active(r) &&
      (r.parent === meal || (r.body.dish === meal && r.body.day === day)),
  );
// Shared meals come in as the owner's own portion.
export function dayFood(records: Rec[], day: string, shared: Rec[] = []) {
  const meals = onDay([...records, ...shared], "meal", day);
  const foods = onDay(records, "food", day);
  const drinks = onDay(records, "drink", day);
  const drunk = (key: "ml" | "sodium" | "potassium" | "magnesium") =>
    sum(drinks.map((d) => d.body[key]));
  const all = (list: { body: { items: Eaten[] } }[]) =>
    totalOf(list.map((r) => r.body));
  return {
    meals,
    foods,
    drinks,
    supplements: onDay(records, "supplement", day),
    planned: all(meals),
    eaten: all(foods),
    water: drunk("ml"),
    sodium: drunk("sodium"),
    potassium: drunk("potassium"),
    magnesium: drunk("magnesium"),
    target: targetOn(records, day),
  };
}

export const drinkText = (b: Bodies["drink"]) =>
  [
    b.ml !== null && b.ml + " ml",
    b.sodium !== null && b.sodium + " mg sodium",
    b.potassium !== null && b.potassium + " mg potassium",
    b.magnesium !== null && b.magnesium + " mg magnesium",
  ]
    .filter(Boolean)
    .join(" · ");
export const doseText = (b: Bodies["supplement"]) =>
  b.quantity === null ? "" : withUnit(b.quantity, b.unit);

// Different entries logged before, the latest first, to log again in one tap.
export function recent<K extends "drink" | "supplement">(
  records: Rec[],
  kind: K,
  most = 4,
  // The latest ones of all the years, the last one first. A record that is also
  // among them counts as it is now.
  earlier: Rec<K>[] = [],
): Rec<K>[] {
  const found = new Map<string, Rec<K>>();
  const label = (r: Rec<"drink" | "supplement">) =>
    r.body.title.toLowerCase() +
    " " +
    (r.kind === "drink" ? drinkText(r.body) : doseText(r.body));
  type Taken = Rec<"drink" | "supplement">[];
  const here = children(records, kind) as Taken;
  const known = new Set(here.map((r) => r.id));
  for (const r of [
    ...(earlier as Taken).filter((r) => !known.has(r.id)).reverse(),
    ...here,
  ]
    .filter(active)
    .reverse()
    .sort((a, b) => b.body.day.localeCompare(a.body.day)))
    if (!found.has(label(r))) found.set(label(r), r as Rec<K>);
  return [...found.values()].slice(0, most);
}
