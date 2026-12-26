import { useState } from "react";
import type { Rec } from "../../../src/contracts/records.ts";
import type { Track } from "../../shared/records.ts";
import { portionText } from "../nutrition/FoodParts.tsx";
import { logsOf } from "../nutrition/intake.ts";
import { MealDrawer } from "./MealDrawer.tsx";

// Today's planned meals, one tap from what to cook.
export default function TodayMeals({
  meals,
  ...track
}: Track & { meals: Rec<"meal">[] }) {
  const [opened, open] = useState<string>();
  const shared = new Set(track.home?.shared.map((s) => s.id));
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
                b.slot,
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
