import { useState } from "react";
import { mealName } from "../../shared/meals.ts";
import type { Track } from "../../shared/records.ts";
import { portionText } from "../nutrition/FoodParts.tsx";
import { logsOf, onDay } from "../nutrition/intake.ts";
import { MealDrawer } from "./MealDrawer.tsx";
import { mealsFor, sharedOf } from "./meals.ts";

// The planned meals of a day, one tap from what to cook.
export default function TodayMeals({
  date,
  ...track
}: Track & { date: string }) {
  const [opened, open] = useState<string>();
  const shared = new Set(
    track.home && sharedOf(track.home, "dish").map((s) => s.id),
  );
  const meals = onDay(
    [...track.records, ...mealsFor(track.home)],
    "meal",
    date,
  );
  if (!meals.length) return null;
  return (
    <section className="todayMeals" aria-label="Meals">
      <h2>Meals</h2>
      {meals.map(({ id, body: b }) => (
        <article key={id}>
          <time>{b.time || "Anytime"}</time>
          <button
            className="entry"
            aria-haspopup="dialog"
            onClick={() => open(id)}
          >
            <span>{b.title}</span>
            <small>
              {[
                mealName(track.home, b),
                portionText(b.portions),
                shared.has(id) && "Shared",
                logsOf(track.records, id, b.day).length
                  ? "Logged"
                  : "Not logged",
              ]
                .filter(Boolean)
                .join(" · ")}
            </small>
          </button>
        </article>
      ))}
      {opened && (
        <div className="career">
          <MealDrawer
            {...track}
            id={opened}
            close={() => {
              document
                .querySelector<HTMLDialogElement>(".drawer[open]")
                ?.close();
              open(undefined);
            }}
          />
        </div>
      )}
    </section>
  );
}
