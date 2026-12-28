import type { ReactNode } from "react";
import {
  foodUnits,
  nutrients,
  type Eaten,
  type FoodItem,
  type Nutrient,
} from "../../../src/contracts/nutrition.ts";
import { Field } from "../../ui/Controls.tsx";
import { Text, numberOrNull } from "../../ui/RecordForm.tsx";
import { nutrientNames, valueText, type Total } from "./intake.ts";

export const Num = ({
  label,
  name,
  value,
  min = "0",
  max,
}: {
  label: string;
  name: string;
  value?: number | null;
  min?: string;
  max: string;
}) => (
  <Text
    label={label}
    name={name}
    type="number"
    inputMode="decimal"
    min={min}
    max={max}
    step="any"
    value={value}
  />
);

// A row being typed. Blank figures stay blank until they are saved as unknown.
export type Typed = Record<"name" | "quantity" | Nutrient, string> & {
  unit: FoodItem["unit"];
  instead?: string;
};
export const typed = (item?: Eaten): Typed => ({
  name: item?.name ?? "",
  quantity: String(item?.quantity ?? ""),
  unit: item?.unit ?? "g",
  instead: item?.instead,
  ...(Object.fromEntries(
    nutrients.map((n) => [n, String(item?.[n] ?? "")]),
  ) as Record<Nutrient, string>),
});
export const itemFrom = ({ instead, ...t }: Typed): Eaten => ({
  name: t.name.trim(),
  quantity: numberOrNull(t.quantity),
  unit: t.unit,
  ...(Object.fromEntries(
    nutrients.map((n) => [n, numberOrNull(t[n])]),
  ) as Record<Nutrient, number | null>),
  ...(instead && { instead }),
});

export function ItemFields({
  title,
  value,
  change,
  remove,
  focus,
  children,
}: {
  // More about it, after the unit.
  children?: ReactNode;
  title: string;
  // Added by a tap, so typing starts here.
  focus?: boolean;
  value: Typed;
  change: (value: Typed) => void;
  remove?: () => void;
}) {
  const known = nutrients.filter((n) => value[n] !== "").length;
  return (
    <fieldset>
      <legend>{title}</legend>
      <Field label="Name">
        <input
          autoFocus={focus}
          required
          pattern=".*\S.*"
          maxLength={200}
          value={value.name}
          onChange={(e) => change({ ...value, name: e.target.value })}
        />
      </Field>
      <Field label="Quantity">
        <input
          type="number"
          inputMode="decimal"
          min="0.001"
          max="100000"
          step="any"
          value={value.quantity}
          onChange={(e) => change({ ...value, quantity: e.target.value })}
        />
      </Field>
      <Field label="Unit">
        <select
          value={value.unit}
          onChange={(e) =>
            change({ ...value, unit: foodUnits[e.target.selectedIndex] })
          }
        >
          {foodUnits.map((u) => (
            <option key={u}>{u}</option>
          ))}
        </select>
      </Field>
      {children}
      <details>
        <summary>
          Nutrition for this quantity ({known} of {nutrients.length} known)
        </summary>
        <div className="fields">
          {nutrients.map((n) => (
            <Field
              key={n}
              label={`${nutrientNames[n]} (${n === "kcal" ? "kcal" : "g"})`}
            >
              <input
                type="number"
                inputMode="decimal"
                min="0"
                max="100000"
                step="any"
                value={value[n]}
                onChange={(e) => change({ ...value, [n]: e.target.value })}
              />
            </Field>
          ))}
        </div>
      </details>
      {remove && (
        <div className="actions">
          <button
            type="button"
            aria-label={"Remove " + title.toLowerCase()}
            onClick={remove}
          >
            Remove
          </button>
        </div>
      )}
    </fieldset>
  );
}

export const totalText = (sum: Total) => {
  const known = nutrients.filter((n) => sum[n].value !== null);
  const gaps = nutrients.some((n) => sum[n].missing);
  return known.length
    ? known
        .map(
          (n) =>
            valueText(n, sum[n].value) +
            (n === "kcal" ? "" : " " + nutrientNames[n].toLowerCase()),
        )
        .join(" · ") + (gaps ? ". Some values are missing." : "")
    : "Nutrition unknown";
};
