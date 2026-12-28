import { useState } from "react";
import { day, shortDate } from "../../shared/dates.ts";
import { mealName } from "../../shared/meals.ts";
import { plural } from "../../shared/plural.ts";
import { period, useHistory } from "../../shared/history.ts";
import { children, type Track } from "../../shared/records.ts";
import { Drawer } from "../../ui/Drawer.tsx";
import { Loaded } from "../../ui/Loaded.tsx";
import { Notes } from "../../ui/RecordForm.tsx";
import { Compared, Items, portionText } from "../nutrition/FoodParts.tsx";
import { MealForm } from "../nutrition/MealForm.tsx";
import { logsOf, total } from "../nutrition/intake.ts";
import { DishForm } from "./DishForm.tsx";
import { cooked, mealsFor, portionsFor, sharedOf } from "./meals.ts";
import { whoText } from "./people.ts";
import "../../ui/records.css";
import "./household.css";

// One planned meal, private or shared, from any screen.
export function MealDrawer({
  id,
  close,
  ...track
}: Track & { id: string; close: () => void }) {
  const { home, records, busy, error, share } = track;
  const [mode, go] = useState<"view" | "edit" | "swap" | "log">("view");
  const dish = home && sharedOf(home, "dish").find((d) => d.id === id);
  const meal =
    mealsFor(home).find((m) => m.id === id) ??
    children(records, "meal").find((m) => m.id === id);
  // Archived here or on the other phone while this was open.
  const b = dish ? dish.body : meal?.body;
  // What was eaten of it, which a week of the household does not hold.
  const past = useHistory(b ? period(["food"], b.day) : null);
  if (!b) return null;
  const logs = logsOf(records, id, b.day);
  const eaten = total(logs.flatMap((l) => l.body.items));
  const back = () => go("view");
  const form = { ...track, done: close, cancel: back };
  const cooking = home && dish ? portionsFor(dish.body, home) : 0;
  return (
    <Drawer
      title={b.title}
      subtitle={[mealName(home, b), shortDate(b.day), b.time]
        .filter(Boolean)
        .join(" · ")}
      onClose={close}
    >
      {mode === "log" && meal ? (
        <MealForm
          {...form}
          kind="food"
          source={meal}
          dish={dish ? id : undefined}
          date={b.day}
        />
      ) : mode !== "view" && home && dish ? (
        <DishForm
          key={mode}
          {...form}
          home={home}
          dish={dish}
          swap={mode === "swap"}
          date={b.day}
        />
      ) : (
        <Loaded {...past}>
          {error && <p role="alert">{error}</p>}
          <p>
            {dish && home
              ? whoText(dish.body, home)
              : meal && portionText(meal.body.portions)}
          </p>
          {dish?.archived ? (
            <p>This meal was removed from the plan.</p>
          ) : (
            <div className="actions">
              {meal && b.day <= day() && (
                <button className="primary" onClick={() => go("log")}>
                  {logs.length ? "Log more" : "Log as eaten"}
                </button>
              )}
              {dish && (
                <>
                  <button onClick={() => go("swap")}>Swap</button>
                  <button onClick={() => go("edit")}>Edit</button>
                </>
              )}
            </div>
          )}
          {b.note && <p className="note">{b.note}</p>}
          <section aria-label="Ingredients">
            <h3>{dish ? "To cook, " + portionText(cooking) : "Ingredients"}</h3>
            <Items
              items={
                dish && home
                  ? cooked(dish.body, home)
                  : (meal?.body.items ?? [])
              }
            />
          </section>
          <Notes items={[["Instructions", b.steps]]} />
          {dish?.body.link && (
            <p>
              <a href={dish.body.link} target="_blank" rel="noreferrer">
                Open recipe link
              </a>
            </p>
          )}
          {meal && (
            <section aria-label="Your nutrition">
              <h3>Your {portionText(meal.body.portions)}</h3>
              <Compared planned={total(meal.body.items)} eaten={eaten} />
              {logs.length > 0 && (
                <p>
                  Logged {plural(logs.length, "time")}. Change a log under
                  Health, Food.
                </p>
              )}
            </section>
          )}
          {dish && !dish.archived && (
            <button
              disabled={busy}
              onClick={() => share([{ ...dish, archived: true }], close)}
            >
              Remove from plan
            </button>
          )}
        </Loaded>
      )}
    </Drawer>
  );
}
