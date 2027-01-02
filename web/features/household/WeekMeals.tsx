import { lazy, Suspense, useState } from "react";
import type { Home, Shared } from "../../../src/contracts/household.ts";
import { day, shift, shortDate, weekOf, weekday } from "../../shared/dates.ts";
import { plural } from "../../shared/plural.ts";
import { mealsUsed } from "../../shared/meals.ts";
import { fitsDay, isVegDay, vegFor } from "../../shared/vegDays.ts";
import { children, type Track } from "../../shared/records.ts";
import { VegDot } from "../nutrition/VegDot.tsx";
import { MealLog } from "../nutrition/MealLog.tsx";
import { PhotoView } from "../nutrition/PhotoView.tsx";
import { onDay } from "../nutrition/intake.ts";
import { LogFood, LoggedFood } from "./LogFood.tsx";
import { mealOf } from "../../../src/contracts/meals.ts";
import { Drawer } from "../../ui/Drawer.tsx";
import { Removed } from "../../ui/RecordForm.tsx";
import { DishForm } from "./DishForm.tsx";
import { MealDrawer } from "./MealDrawer.tsx";
import { Templates } from "./Templates.tsx";
import { sharedWhen } from "./buying.ts";
import { inWeek, mealsFor, repeatOf, sharedOf, skipped } from "./meals.ts";
import { ownMeals, ownRepeatOf, ownSkipped } from "./ownMeals.ts";
import { whoText } from "./people.ts";

const MealSettings = lazy(() => import("./MealSettings.tsx"));

type Open =
  { id: string } | { log: string } | { day: string } | "templates" | "settings";
export function Week({
  home,
  week,
  ...track
}: Track & { home: Home; week: string }) {
  const [opened, open] = useState<Open>();
  // A phone shows one day of the week at a time: today, or the first.
  const [folds, fold] = useState<Record<string, boolean>>({});
  const shown = day() >= week && day() <= shift(week, 6) ? day() : week;
  const shut = (d: string) => folds[d] ?? d !== shown;
  const close = () => {
    document.querySelector<HTMLDialogElement>(".drawer[open]")?.close();
    open(undefined);
  };
  // Meals of only this person stand beside the shared ones.
  const own = new Set<string>();
  const dishes: Pick<Shared<"dish">, "id" | "body">[] = [
    ...inWeek(home, week),
    ...ownMeals(home, track.records, week, shift(week, 6)).map(
      ({ id, body }) => {
        own.add(id);
        return { id, body: { ...body, servings: 1, link: "", portions: {} } };
      },
    ),
  ];
  const left = [
    ...skipped(home, week, shift(week, 6)),
    ...ownSkipped(home, track.records, week, shift(week, 6)),
  ];
  const all = { ...track, home };
  const on = (d: string) =>
    dishes
      .filter((x) => x.body.day === d)
      .sort((a, b) => (a.body.time || "~").localeCompare(b.body.time || "~"));
  // This person's part of these dishes, as they log it.
  const portions = (ids: string[], d: string) =>
    [...mealsFor(home, d), ...ownMeals(home, track.records, d)].filter((m) =>
      ids.includes(m.id),
    );
  // Logged without a plan. What was logged of a dish shows at the dish.
  const eaten = (d: string) =>
    onDay(track.records, "food", d).filter(
      (f) => !on(d).some((x) => f.parent === x.id || f.body.dish === x.id),
    );
  const log = children(track.records, "food").find(
    (f) =>
      opened &&
      typeof opened === "object" &&
      "log" in opened &&
      f.id === opened.log,
  );
  const todayDay = day();
  const yesterdayDay = shift(todayDay, -1);
  const yesterdayDishes = sharedOf(home, "dish").filter(
    (d) => !d.archived && d.body.day === yesterdayDay,
  );
  const todaySlots = new Set(
    sharedOf(home, "dish")
      .filter((d) => !d.archived && d.body.day === todayDay)
      .map((d) => mealOf(d.body) + "|" + d.body.title.trim().toLowerCase()),
  );
  const copyYesterday = () => {
    const add = yesterdayDishes
      .filter(
        (d) =>
          !todaySlots.has(
            mealOf(d.body) + "|" + d.body.title.trim().toLowerCase(),
          ),
      )
      .map((d) => ({
        kind: "dish" as const,
        id: crypto.randomUUID(),
        archived: false,
        body: { ...d.body, day: todayDay },
      }));
    if (add.length) track.share(add, () => {});
  };
  const pantryItems = Object.entries(sharedWhen(home))
    .filter(([, w]) => w === "pantry")
    .map(([name]) => name);
  return (
    <>
      <div className="actions mealWeekActions">
        <LogFood {...all} />
        <button
          className="mealLink"
          aria-haspopup="dialog"
          onClick={() => open("templates")}
        >
          Copy week
        </button>
        {yesterdayDishes.length > 0 && (
          <button
            type="button"
            className="mealLink"
            disabled={track.busy}
            onClick={copyYesterday}
          >
            Copy yesterday
          </button>
        )}
      </div>
      {pantryItems.length > 0 && (
        <p className="note">At home: {pantryItems.join(", ")}</p>
      )}
      <div className="weekDays">
        {weekOf(week).map((d) => (
          <section
            key={d}
            aria-label={weekday(d)}
            aria-current={d === day() ? "date" : undefined}
            data-shut={shut(d) || undefined}
          >
            <div className="bar">
              <h3>
                {weekday(d)} <small>{shortDate(d)}</small>
              </h3>
              {on(d).length + eaten(d).length > 0 && (
                <button
                  className="foldDay"
                  aria-expanded={!shut(d)}
                  aria-label={
                    (shut(d) ? "Show " : "Hide ") + "meals of " + weekday(d)
                  }
                  onClick={() => fold({ ...folds, [d]: !shut(d) })}
                >
                  {shut(d)
                    ? plural(on(d).length + eaten(d).length, "meal")
                    : "Hide"}
                </button>
              )}
              {d >= day() && (
                <button
                  aria-haspopup="dialog"
                  aria-label={"Add a meal on " + weekday(d)}
                  onClick={() => {
                    fold({ ...folds, [d]: false });
                    open({ day: d });
                  }}
                >
                  + Meal
                </button>
              )}
            </div>
            {isVegDay(home, d) && (
              <p className="vegFor">
                Vegetarian for{" "}
                {vegFor(home, d)
                  .map((m) => (m.id === home.me ? "you" : m.name))
                  .join(" and ")}
              </p>
            )}
            {!on(d).length && !eaten(d).length && <p>Nothing planned.</p>}
            {mealsUsed(
              home,
              [...on(d), ...eaten(d)].map((x) => x.body),
            ).map(({ id: type, name }) => {
              const here = on(d).filter((x) => mealOf(x.body) === type);
              const mine =
                d > day()
                  ? []
                  : portions(
                      here.map((x) => x.id),
                      d,
                    );
              return (
                <div className="slot" key={type}>
                  <h4>{name}</h4>
                  {here.map((x) => (
                    <button
                      className="card"
                      key={x.id}
                      aria-haspopup="dialog"
                      onClick={() => open({ id: x.id })}
                    >
                      {x.body.title}
                      <VegDot veg={x.body.veg} />
                      <small>
                        {[
                          x.body.time,
                          (repeatOf(home, x.id) ??
                            ownRepeatOf(track.records, x.id)) &&
                            "Repeats",
                          own.has(x.id) ? "Just me" : whoText(x.body, home),
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </small>
                      {!fitsDay(
                        home,
                        x.body,
                        d,
                        own.has(x.id) ? home.me : undefined,
                      ) && (
                        <small>
                          {x.body.veg === false
                            ? "Not vegetarian"
                            : "Not marked as vegetarian"}
                        </small>
                      )}
                    </button>
                  ))}
                  {mine.length > 0 && (
                    <MealLog
                      {...track}
                      meals={mine}
                      name={name + ", " + weekday(d)}
                      picture
                    />
                  )}
                  {eaten(d)
                    .filter((f) => mealOf(f.body) === type)
                    .map((f) => (
                      <div className="foodCard" key={f.id}>
                        {f.body.photo && (
                          <PhotoView
                            id={f.body.photo}
                            title={f.body.title}
                            small
                          />
                        )}
                        <button
                          className="card"
                          aria-haspopup="dialog"
                          onClick={() => open({ log: f.id })}
                        >
                          {f.body.title}
                          <small>
                            Eaten{f.body.time && " · " + f.body.time}
                          </small>
                        </button>
                      </div>
                    ))}
                </div>
              );
            })}
            {left
              .filter((x) => x.body.day === d)
              .map((x) => (
                <p key={x.id}>{x.body.title} is skipped on this day.</p>
              ))}
          </section>
        ))}
      </div>
      <div className="actions">
        <button aria-haspopup="dialog" onClick={() => open("templates")}>
          Copy or use a template
        </button>
        <button aria-haspopup="dialog" onClick={() => open("settings")}>
          Meals and times
        </button>
      </div>
      <Removed
        items={sharedOf(home, "dish").filter(
          (d) =>
            d.body.day >= (week > day() ? week : day()) &&
            d.body.day < shift(week, 7),
        )}
        busy={track.busy}
        label={(d) => d.body.title + ", " + shortDate(d.body.day)}
        restore={(d) => track.share([d])}
      />
      {opened === "templates" ? (
        <Drawer
          title="Copy or use a template"
          subtitle={"Week of " + shortDate(week)}
          onClose={close}
        >
          <Templates {...all} week={week} close={close} />
        </Drawer>
      ) : opened === "settings" ? (
        <Drawer
          title="Meals and times"
          subtitle="The meals of a day"
          onClose={close}
        >
          <Suspense fallback={<p role="status">Loading…</p>}>
            <MealSettings {...all} close={close} />
          </Suspense>
        </Drawer>
      ) : opened && "id" in opened ? (
        <MealDrawer {...all} id={opened.id} close={close} />
      ) : opened && "log" in opened ? (
        log && <LoggedFood {...all} log={log} close={close} />
      ) : (
        opened && (
          <Drawer
            title="Plan a meal"
            subtitle={weekday(opened.day) + ", " + shortDate(opened.day)}
            onClose={close}
          >
            <DishForm {...all} date={opened.day} done={close} cancel={close} />
          </Drawer>
        )
      )}
    </>
  );
}
