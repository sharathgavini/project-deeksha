import { mealOf } from "../../../src/contracts/meals.ts";
import { day } from "../../shared/dates.ts";
import { plural } from "../../shared/plural.ts";
import type { Track } from "../../shared/records.ts";
import { mealsFor } from "../household/meals.ts";
import { ownRepeated } from "../household/ownMeals.ts";
import { totalText } from "../nutrition/ItemFields.tsx";
import { dayFood, logsOf } from "../nutrition/intake.ts";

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
  return (
    <section className="career" aria-label="Food today">
      <div>
        <div className="bar sectionBar">
          <h2>Food today</h2>
          <button onClick={open}>Open food</button>
        </div>
        <p>{foods.length ? totalText(eaten) : "No food logged yet."}</p>
        <p>
          {[
            left > 0 && plural(left, "planned meal") + " not logged",
            water.value === null
              ? "No drinks logged"
              : water.value +
                (target?.body.water ? ` of ${target.body.water}` : "") +
                " ml drunk",
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </div>
    </section>
  );
}
