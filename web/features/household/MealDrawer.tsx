import { useState } from "react";
import { day, shortDate } from "../../shared/dates.ts";
import { mealName } from "../../shared/meals.ts";
import { plural } from "../../shared/plural.ts";
import { period, useHistory } from "../../shared/history.ts";
import { repeatText } from "../../shared/repeats.ts";
import type { Track } from "../../shared/records.ts";
import { useTapped } from "../../shared/saving.ts";
import { VegDot } from "../nutrition/VegDot.tsx";
import { Drawer } from "../../ui/Drawer.tsx";
import { Loaded } from "../../ui/Loaded.tsx";
import { Notes } from "../../ui/RecordForm.tsx";
import { ateId, ateIt, isSaved } from "../nutrition/ateIt.ts";
import { Compared, Items, portionText } from "../nutrition/FoodParts.tsx";
import { MealForm } from "../nutrition/MealForm.tsx";
import { logsOf, totalOf } from "../nutrition/intake.ts";
import { DishForm } from "./DishForm.tsx";
import { endedBefore } from "../../ui/RepeatFields.tsx";
import { cooked, dishOf, mealsFor, portionsFor, repeatOf } from "./meals.ts";
import { ownMeal, ownRepeatOf } from "./ownMeals.ts";
import { whoText } from "./people.ts";
import "../../ui/records.css";
import "./household.css";

// One planned meal, private or shared, from any screen.
export function MealDrawer({
  id,
  close,
  ...track
}: Track & { id: string; close: () => void }) {
  const { home, records, busy, error, save, share } = track;
  const [mode, go] = useState<
    "view" | "edit" | "swap" | "log" | "repeat" | "copy"
  >("view");
  // Which button of this dialog is saving, to say so on it.
  const [saving, ask] = useTapped(busy);
  const dish = home && dishOf(home, id);
  // A private one, which only this person has.
  const own = dish ? undefined : ownMeal(home, records, id);
  const meal = dish
    ? mealsFor(home, dish.body.day).find((m) => m.id === id)
    : own;
  const repeat = (home && repeatOf(home, id)) ?? ownRepeatOf(records, id);
  // Archived here or on the other phone while this was open.
  const b = dish ? dish.body : meal?.body;
  // What was eaten of it, which a week of the household does not hold.
  const past = useHistory(b ? period(["food"], b.day) : null);
  if (!b) return null;
  const logs = logsOf(records, id, b.day);
  const eaten = totalOf(logs.map((l) => l.body));
  const oneTap = meal && logs.find((l) => l.id === ateId(meal));
  const repeats = repeat && !repeat.archived ? repeat : undefined;
  const locked = !!dish && b.day < day();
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
      {mode === "repeat" && repeat ? (
        <DishForm {...form} repeat={repeat} date={b.day} />
      ) : mode === "log" && meal ? (
        <MealForm
          {...form}
          kind="food"
          source={meal}
          dish={isSaved(meal, records) ? undefined : id}
          date={b.day}
        />
      ) : mode === "copy" && (dish || own) ? (
        <DishForm {...form} copy={dish ?? own} date={b.day} />
      ) : mode === "edit" && own ? (
        <MealForm {...form} kind="meal" record={own} date={b.day} />
      ) : mode !== "view" && home && dish ? (
        <DishForm
          key={mode}
          {...form}
          dish={dish}
          swap={mode === "swap"}
          date={b.day}
        />
      ) : (
        <Loaded {...past}>
          {error && <p role="alert">{error}</p>}
          <p>
            <VegDot veg={b.veg} />
            {dish && home
              ? whoText(dish.body, home)
              : meal && portionText(meal.body.portions)}
          </p>
          {dish?.archived ? (
            <p>This meal was removed from the plan.</p>
          ) : (
            <div className="actions">
              {meal && b.day <= day() && (
                <>
                  {!logs.length && (
                    <button
                      className="primary"
                      disabled={busy}
                      aria-busy={saving === "log"}
                      onClick={() => {
                        ask("log");
                        void save([ateIt(meal, records)], close);
                      }}
                    >
                      {saving === "log" ? "Logging…" : "Log food"}
                    </button>
                  )}
                  <button onClick={() => go("log")}>
                    {logs.length ? "Log more" : "Log with changes"}
                  </button>
                </>
              )}
              {!locked && (
                <>
                  {dish && <button onClick={() => go("swap")}>Swap</button>}
                  <button onClick={() => go("edit")}>
                    {repeats ? "Change this day" : "Edit"}
                  </button>
                  {b.day >= day() && (
                    <button onClick={() => go("copy")}>
                      Use for another meal
                    </button>
                  )}
                </>
              )}
            </div>
          )}
          {locked && !dish?.archived && <p>Past meals are locked.</p>}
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
              <Compared planned={totalOf([meal.body])} eaten={eaten} />
              {logs.length > 0 && (
                <p>
                  Logged {plural(logs.length, "time")}. Change a log under
                  Health, Food.
                </p>
              )}
              {oneTap && (
                <button
                  disabled={busy}
                  aria-busy={saving === "undo"}
                  onClick={() => {
                    ask("undo");
                    void save([{ ...oneTap, archived: true }]);
                  }}
                >
                  {saving === "undo"
                    ? "Undoing…"
                    : oneTap.body.photo
                      ? "Undo and delete its photo for good"
                      : "Undo"}
                </button>
              )}
            </section>
          )}
          {repeats && b.day >= day() && (
            <section aria-label="Repeat">
              <h3>Repeat</h3>
              <p>{repeatText(repeats.body)}</p>
              <div className="actions">
                <button onClick={() => go("repeat")}>
                  Change from this day on
                </button>
                <button
                  disabled={busy}
                  onClick={() => {
                    const ended = endedBefore(repeats, b.day);
                    if (ended.kind === "repeat") share([ended], close);
                    else save([ended], close);
                  }}
                >
                  Stop from this day on
                </button>
              </div>
            </section>
          )}
          {!locked && !dish?.archived && (
            <button
              disabled={busy}
              onClick={() =>
                dish
                  ? share([{ ...dish, archived: true }], close)
                  : own && save([{ ...own, archived: true }], close)
              }
            >
              {repeats ? "Skip this day" : "Remove from plan"}
            </button>
          )}
        </Loaded>
      )}
    </Drawer>
  );
}
