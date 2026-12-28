import { useState } from "react";
import { mealOf } from "../../../src/contracts/meals.ts";
import { mealsUsed } from "../../shared/meals.ts";
import type { Track } from "../../shared/records.ts";
import { day } from "../../shared/dates.ts";
import { isVegDay } from "../../shared/vegDays.ts";
import { portionText } from "../nutrition/FoodParts.tsx";
import { VegDot } from "../../ui/VegDot.tsx";
import { MealLog } from "../nutrition/MealLog.tsx";
import { logsOf, onDay } from "../nutrition/intake.ts";
import { MealDrawer } from "./MealDrawer.tsx";
import { mealsFor } from "./meals.ts";
import { ownRepeated } from "./ownMeals.ts";
import "./todayMeals.css";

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
      {mealsUsed(
        track.home,
        meals.map((m) => m.body),
      ).map(({ id: type, name }) => {
        const dishes = meals.filter((m) => mealOf(m.body) === type);
        return (
          <article key={type}>
            <time>{dishes[0].body.time || "Anytime"}</time>
            <div className="dishes">
              <h3>{name}</h3>
              {dishes.map(({ id, body: b }) => (
                <button
                  className="entry"
                  key={id}
                  aria-haspopup="dialog"
                  onClick={() => open(id)}
                >
                  <span>
                    {b.title}
                    <VegDot veg={b.veg} />
                  </span>
                  <small>
                    {[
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
              ))}
              {date <= day() && (
                <MealLog {...track} meals={dishes} name={name} picture />
              )}
            </div>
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
