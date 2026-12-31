import "../../ui/weekNav.css";
import { useState } from "react";
import type { Rec } from "../../../src/contracts/records.ts";
import { day, shift } from "../../shared/dates.ts";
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
import { ownRepeated } from "../household/ownMeals.ts";
import type { Open } from "../nutrition/foodPanel.ts";
import { dayFood } from "../nutrition/intake.ts";
import { DayDrinks, DaySupplements } from "./DayIntake.tsx";
import { DayMeals } from "./DayMeals.tsx";
import { DayTotals } from "./DayTotals.tsx";
import { FoodDrawer } from "./FoodDrawer.tsx";
import { LastWeek } from "./LastWeek.tsx";
import { recordLabel } from "./recordLabel.ts";

export default function Food({
  meals,
  ...track
}: Track & {
  // Opens the week and the groceries, which have a screen of their own.
  meals: () => void;
}) {
  const { records, busy, save } = track;
  const [date, go] = useState(day());
  const [opened, open] = useState<Open>();
  const shared = mealsFor(track.home, date);
  const shown = together(
    useHistory(period(["food"], date)),
    useSharedWeek(date),
  );
  const isShared = (id: string) => shared.some((m) => m.id === id);
  const food = dayFood(records, date, [
    ...shared,
    ...ownRepeated(track.home, records, date),
  ]);
  const today = date === day();
  const logged = date <= day();
  const intake = { food, date, records, busy, save, open };
  const removed = (["meal", "food", "drink", "supplement"] as const).flatMap(
    (kind) =>
      (children(records, kind) as Rec<"meal">[]).filter(
        (r) => r.body.day === date,
      ),
  );
  return (
    <>
      <div className="foodBar">
        <div className="weekNav">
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
        </div>
        <div className="buttons">
          {!today && <button onClick={() => go(day())}>Today</button>}
          <button
            aria-haspopup="dialog"
            onClick={() => open({ name: "recipes" })}
          >
            Recipes
          </button>
          <button onClick={meals}>Meals</button>
        </div>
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
            busy={busy}
            save={save}
            sendPhoto={track.sendPhoto}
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
