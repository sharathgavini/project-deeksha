import { useState } from "react";
import { mealName } from "../../shared/meals.ts";
import type { Track } from "../../shared/records.ts";
import { day } from "../../shared/dates.ts";
import { isVegDay } from "../../shared/vegDays.ts";
import { ateIt } from "../nutrition/ateIt.ts";
import { portionText } from "../nutrition/FoodParts.tsx";
import { logsOf, onDay } from "../nutrition/intake.ts";
import { MealDrawer } from "./MealDrawer.tsx";
import { mealsFor } from "./meals.ts";
import { ownRepeated } from "./ownMeals.ts";

// The planned meals of a day, one tap from what to cook.
export default function TodayMeals({
  date,
  week,
  ...track
}: Track & { date: string; week: () => void }) {
  const [opened, open] = useState<string>();
  const shared = new Set(mealsFor(track.home, date).map((m) => m.id));
  const meals = onDay(
    [
      ...track.records,
      ...ownRepeated(track.home, track.records, date),
      ...mealsFor(track.home, date),
    ],
    "meal",
    date,
  );
  if (!meals.length) return null;
  return (
    <section className="todayMeals" aria-label="Meals">
      <div className="heading">
        <h2>Meals</h2>
        <button onClick={week}>Week</button>
      </div>
      {isVegDay(track.home, date) && <p>Vegetarian day.</p>}
      {meals.map((meal) => {
        const { id, body: b } = meal;
        const eaten = logsOf(track.records, id, b.day).length > 0;
        return (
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
                  eaten ? "Logged" : "Not logged",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </small>
            </button>
            {!eaten && date <= day() && (
              <button
                className="toToday"
                disabled={track.busy}
                aria-label={"Ate " + b.title}
                onClick={() => track.save([ateIt(meal, track.records)])}
              >
                Ate it
              </button>
            )}
          </article>
        );
      })}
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
