import { lazy, Suspense, useState } from "react";
import type { Home, Shared } from "../../../src/contracts/household.ts";
import { day, shift, shortDate, weekOf, weekday } from "../../shared/dates.ts";
import { mealName, mealOrder } from "../../shared/meals.ts";
import { fitsDay, isVegDay, vegFor } from "../../shared/vegDays.ts";
import type { Track } from "../../shared/records.ts";
import { Drawer } from "../../ui/Drawer.tsx";
import { Removed } from "../../ui/RecordForm.tsx";
import { DishForm } from "./DishForm.tsx";
import { MealDrawer } from "./MealDrawer.tsx";
import { Templates } from "./Templates.tsx";
import { inWeek, repeatOf, sharedOf, skipped } from "./meals.ts";
import { ownMeals, ownRepeatOf, ownSkipped } from "./ownMeals.ts";
import { whoText } from "./people.ts";

const MealSettings = lazy(() => import("./MealSettings.tsx"));

type Open = { id: string } | { day: string } | "templates" | "settings";
export function Week({
  home,
  week,
  ...track
}: Track & { home: Home; week: string }) {
  const [opened, open] = useState<Open>();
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
  const place = mealOrder(home);
  const all = { ...track, home };
  return (
    <>
      <div className="weekDays">
        {weekOf(week).map((d) => (
          <section
            key={d}
            aria-label={weekday(d)}
            aria-current={d === day() ? "date" : undefined}
          >
            <div className="bar">
              <h3>
                {weekday(d)} <small>{shortDate(d)}</small>
              </h3>
              {d >= day() && (
                <button
                  aria-haspopup="dialog"
                  aria-label={"Add a meal on " + weekday(d)}
                  onClick={() => open({ day: d })}
                >
                  + Meal
                </button>
              )}
            </div>
            {isVegDay(home, d) && (
              <p>
                Vegetarian for{" "}
                {vegFor(home, d)
                  .map((m) => (m.id === home.me ? "you" : m.name))
                  .join(" and ")}
              </p>
            )}
            {!dishes.some((x) => x.body.day === d) && <p>Nothing planned.</p>}
            {dishes
              .filter((x) => x.body.day === d)
              .sort(
                (a, b) =>
                  place(a.body) - place(b.body) ||
                  (a.body.time || "~").localeCompare(b.body.time || "~"),
              )
              .map((x) => (
                <button
                  className="card"
                  key={x.id}
                  aria-haspopup="dialog"
                  onClick={() => open({ id: x.id })}
                >
                  {x.body.title}
                  <small>
                    {[
                      mealName(home, x.body),
                      x.body.time,
                      (repeatOf(home, x.id) ??
                        ownRepeatOf(track.records, x.id)) &&
                        "Repeats",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </small>
                  <small>
                    {own.has(x.id) ? "Just me" : whoText(x.body, home)}
                  </small>
                  {(x.body.veg ||
                    !fitsDay(
                      home,
                      x.body,
                      d,
                      own.has(x.id) ? home.me : undefined,
                    )) && (
                    <small>
                      {x.body.veg
                        ? "Vegetarian"
                        : x.body.veg === false
                          ? "Not vegetarian"
                          : "Not marked as vegetarian"}
                    </small>
                  )}
                </button>
              ))}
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
