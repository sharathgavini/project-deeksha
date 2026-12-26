import {
  nutrients,
  type Eaten,
  type FoodItem,
} from "../../../src/contracts/nutrition.ts";
import type { Bodies, Rec } from "../../../src/contracts/records.ts";

export const round = (n: number, places: number) =>
  Math.round(n * 10 ** places) / 10 ** places;

export const scale = <T extends FoodItem>(items: T[], by: number): T[] =>
  items.map((item) => {
    const times = (n: number | null) =>
      n === null ? null : Number((n * by).toPrecision(10));
    return {
      ...item,
      quantity: times(item.quantity),
      ...Object.fromEntries(nutrients.map((n) => [n, times(item[n])])),
    };
  });
export const portionsOf = (
  recipe: Pick<Bodies["recipe"], "items" | "servings">,
  portions: number,
) => scale(recipe.items, portions / recipe.servings);

type Planned = Rec<"meal"> | Rec<"food">;
// Where a meal or log started. Records without it are older, so it is read
// from their parent or from what they marked.
export const originOf = ({ kind, parent, body }: Planned) =>
  body.origin ??
  (parent
    ? kind === "meal"
      ? "recipe"
      : "plan"
    : body.items.some((i) => i.portioned)
      ? "recipe"
      : "typed");
// Which items another portion scales. A record with an origin or a mark says it
// itself. An older one scales what its recipe or plan has too, by name and
// unit, and keeps the rest as entered.
export const followsPortions = (
  { body }: Planned,
  source?: Rec<"recipe"> | Rec<"meal">,
): boolean[] => {
  const explicit = (b: Planned["body"]) =>
    !!b.origin || b.items.some((i) => i.portioned);
  if (explicit(body)) return body.items.map((i) => !!i.portioned);
  const theirs: Eaten[] =
    source?.kind === "meal" &&
    originOf(source) !== "typed" &&
    explicit(source.body)
      ? source.body.items.filter((i) => i.portioned)
      : (source?.body.items ?? []);
  return body.items.map(
    (i) =>
      !i.instead && theirs.some((s) => s.name === i.name && s.unit === i.unit),
  );
};

const words = /^(cup|piece|slice|serving|tablet|capsule|scoop|drop)$/;
export const withUnit = (n: number, unit: string) =>
  `${n < 1 ? Number(n.toPrecision(2)) : round(n, 2)} ${unit}${n > 1 && words.test(unit) ? "s" : ""}`;
export const amountText = ({
  quantity,
  unit,
}: Pick<FoodItem, "quantity" | "unit">) =>
  quantity === null ? "" : withUnit(quantity, unit);
