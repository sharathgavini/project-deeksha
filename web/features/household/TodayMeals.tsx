import { useState } from "react";
import { mealOf } from "../../../src/contracts/meals.ts";
import { mealsUsed } from "../../shared/meals.ts";
import { children, type Track } from "../../shared/records.ts";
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
  const waterMl = onDay(track.records, "drink", date).reduce(
    (sum, d) => sum + (d.body.ml ?? 0),
    0,
  );
  const addWater = (ml: number) =>
    track.save([
      {
        kind: "drink",
        id: crypto.randomUUID(),
        parent: null,
        archived: false,
        body: {
          day: date,
          time: "",
          title: "Water",
          ml,
          sodium: null,
          potassium: null,
          magnesium: null,
          note: "",
        },
      },
    ]);
  const recentFoods = [
    ...new Map(
      children(track.records, "food")
        .filter((f) => f.body.title.trim())
        .sort((a, b) => b.body.day.localeCompare(a.body.day))
        .map((f) => [f.body.title.toLowerCase(), f]),
    ).values(),
  ].slice(0, 3);
  const quickLog = (food: (typeof recentFoods)[number]) => {
    const { photo: _, ...body } = food.body;
    return track.save([
      {
        kind: "food",
        id: crypto.randomUUID(),
        parent: null,
        archived: false,
        body: {
          ...body,
          day: date,
          time: "",
        },
      },
    ]);
  };
  const hydration = date === day() && (
    <div className="actions">
      <small>Water · {waterMl} ml</small>
      {[250, 500].map((ml) => (
        <button
          key={ml}
          type="button"
          disabled={track.busy}
          onClick={() => void addWater(ml)}
        >
          +{ml} ml
        </button>
      ))}
    </div>
  );
  const quickMeals = date === day() && recentFoods.length > 0 && (
    <div className="actions">
      {recentFoods.map((f) => (
        <button
          key={f.id}
          type="button"
          disabled={track.busy}
          onClick={() => void quickLog(f)}
        >
          Log {f.body.title}
        </button>
      ))}
    </div>
  );
  if (!meals.length)
    return date === day() ? (
      <section className="todayMeals" aria-label="Meals">
        {hydration}
        {quickMeals}
      </section>
    ) : null;
  return (
    <section className="todayMeals" aria-label="Meals">
      <div className="heading">
        <h2>Meals</h2>
        <button onClick={week}>Week</button>
      </div>
      {hydration}
      {quickMeals}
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
