import { useState } from "react";
import type { Rec } from "../../../src/contracts/records.ts";
import { day, monday, shift } from "../../shared/dates.ts";
import {
  period,
  together,
  useHistory,
  useSharedWeek,
} from "../../shared/history.ts";
import { children, type Track } from "../../shared/records.ts";
import { Loaded } from "../../ui/Loaded.tsx";
import { Removed } from "../../ui/RecordForm.tsx";
import { mealsFor } from "../household/meals.ts";
import { SharedWeek } from "../household/SharedWeek.tsx";
import type { Open } from "../nutrition/foodPanel.ts";
import { dayFood } from "../nutrition/intake.ts";
import { DayDrinks, DaySupplements } from "./DayIntake.tsx";
import { DayMeals } from "./DayMeals.tsx";
import { DayTotals } from "./DayTotals.tsx";
import { FoodDrawer } from "./FoodDrawer.tsx";
import { LastWeek } from "./LastWeek.tsx";
import { recordLabel } from "./recordLabel.ts";

const views = ["Day", "Week", "Groceries"] as const;
export default function Food(track: Track) {
  const { records, busy, save } = track;
  const [date, go] = useState(day());
  const [view, show] = useState<(typeof views)[number]>("Day");
  const [week, goWeek] = useState(monday(day()));
  const [opened, open] = useState<Open>();
  const shared = mealsFor(track.home);
  const shown = together(
    useHistory(period(["food"], date)),
    useSharedWeek(date),
  );
  const isShared = (id: string) => shared.some((m) => m.id === id);
  const food = dayFood(records, date, shared);
  const today = date === day();
  const logged = date <= day();
  const intake = { food, date, records, busy, save, open };
  const removed = (["meal", "food", "drink", "supplement"] as const).flatMap(
    (kind) =>
      (children(records, kind) as Rec<"meal">[]).filter(
        (r) => r.body.day === date,
      ),
  );
  const switcher = (
    <div className="views" role="group" aria-label="Food views">
      {views.map((v) => (
        <button key={v} aria-pressed={v === view} onClick={() => show(v)}>
          {v}
        </button>
      ))}
    </div>
  );
  if (view !== "Day")
    return (
      <>
        {switcher}
        <SharedWeek {...track} view={view} week={week} go={goWeek} />
      </>
    );
  return (
    <>
      {switcher}
      <div className="dayBar">
        <button aria-label="Day before" onClick={() => go(shift(date, -1))}>
          ‹
        </button>
        <input
          type="date"
          aria-label="Food day"
          max="9999-12-25"
          value={date}
          onChange={(e) =>
            e.target.value && e.target.validity.valid && go(e.target.value)
          }
        />
        <button aria-label="Day after" onClick={() => go(shift(date, 1))}>
          ›
        </button>
        {!today && <button onClick={() => go(day())}>Today</button>}
        <button
          className="recipes"
          aria-haspopup="dialog"
          onClick={() => open({ name: "recipes" })}
        >
          Recipes
        </button>
      </div>
      <Loaded {...shown}>
        <div className="foodDay">
          <DayMeals
            food={food}
            home={track.home}
            records={records}
            logged={logged}
            isShared={isShared}
            open={open}
          />
          <DayTotals food={food} open={open} />
          <DayDrinks {...intake} />
          <DaySupplements {...intake} />
        </div>
        <Removed
          items={removed}
          busy={busy}
          label={recordLabel}
          restore={(r) => save([r])}
        />
      </Loaded>
      <LastWeek records={records} date={date} go={go} />
      {opened && (
        <FoodDrawer
          opened={opened}
          open={open}
          date={date}
          target={food.target}
          track={track}
        />
      )}
    </>
  );
}
