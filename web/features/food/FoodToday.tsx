import type { ReactNode } from "react";
import { mealOf } from "../../../src/contracts/meals.ts";
import { nutrients } from "../../../src/contracts/nutrition.ts";
import { day } from "../../shared/dates.ts";
import type { Track } from "../../shared/records.ts";
import { mealsFor } from "../household/meals.ts";
import { ownRepeated } from "../household/ownMeals.ts";
import { Known } from "../nutrition/FoodParts.tsx";
import {
  dayFood,
  logsOf,
  nutrientNames,
  valueText,
} from "../nutrition/intake.ts";

// The day at a glance, for the Health overview.
export function FoodToday({
  records,
  home,
  open,
}: Pick<Track, "records" | "home"> & {
  open: () => void;
}) {
  const { meals, foods, eaten, water, target } = dayFood(records, day(), [
    ...mealsFor(home, day()),
    ...ownRepeated(home, records, day()),
  ]);
  // The dishes of one meal count as one.
  const left = new Set(
    meals
      .filter((m) => !logsOf(records, m.id, m.body.day).length)
      .map((m) => mealOf(m.body)),
  ).size;
  const rows: [string, ReactNode][] = [
    ...(foods.length ? nutrients : []).map((n): [string, ReactNode] => [
      nutrientNames[n],
      <Known key={n} sum={eaten[n]} text={(v) => valueText(n, v)} />,
    ]),
    [
      "Drinks",
      water.value === null
        ? "Not logged"
        : water.value +
          (target?.body.water ? ` of ${target.body.water}` : "") +
          " ml",
    ],
  ];
  if (left > 0) rows.push(["Planned meals not logged", left]);
  return (
    <section className="career" aria-label="Food today">
      <div>
        <div className="bar sectionBar">
          <h2>Food today</h2>
          <button onClick={open}>Open food</button>
        </div>
        {!foods.length && <p>No food logged yet.</p>}
        <dl>
          {rows.map(([name, value]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
