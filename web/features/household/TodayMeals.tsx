import { useState } from "react";
import { mealOf } from "../../../src/contracts/meals.ts";
import { doseUnits } from "../../../src/contracts/nutrition.ts";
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
  const [suppName, setSuppName] = useState("");
  const [suppQty, setSuppQty] = useState("1");
  const [suppUnit, setSuppUnit] =
    useState<(typeof doseUnits)[number]>("tablet");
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
  const waterTarget = children(track.records, "intake")
    .filter((i) => i.body.from <= date && i.body.water !== null)
    .sort((a, b) => a.body.from.localeCompare(b.body.from))
    .at(-1)?.body.water;
  const waterPct =
    waterTarget && waterTarget > 0
      ? Math.min(100, Math.round((waterMl / waterTarget) * 100))
      : 0;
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
        .sort((a, b) => a.body.day.localeCompare(b.body.day))
        .map((f) => [f.body.title.trim().toLowerCase(), f]),
    ).values(),
  ]
    .reverse()
    .slice(0, 3);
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
  const takenToday = new Set(
    onDay(track.records, "supplement", date).map((s) =>
      s.body.title.trim().toLowerCase(),
    ),
  );
  const recentSupps = [
    ...new Map(
      children(track.records, "supplement")
        .filter((s) => s.body.title.trim())
        .sort((a, b) => a.body.day.localeCompare(b.body.day))
        .map((s) => [s.body.title.trim().toLowerCase(), s]),
    ).values(),
  ]
    .reverse()
    .slice(0, 6);
  const logSupp = (
    title: string,
    quantity: number | null = 1,
    unit: (typeof recentSupps)[number]["body"]["unit"] = "tablet",
  ) =>
    track.save([
      {
        kind: "supplement",
        id: crypto.randomUUID(),
        parent: null,
        archived: false,
        body: { day: date, time: "", title, quantity, unit, note: "" },
      },
    ]);
  const supplements = date === day() && (
    <div className="uxBlock">
      <div className="uxHead">
        <span className="uxLabel">Supplements &amp; meds</span>
      </div>
      {recentSupps.length > 0 && (
        <div className="uxChips">
          {recentSupps.map((s) => {
            const done = takenToday.has(s.body.title.trim().toLowerCase());
            return (
              <button
                key={s.id}
                type="button"
                className={done ? "uxChip done" : "uxChip"}
                disabled={track.busy || done}
                aria-pressed={done}
                onClick={() =>
                  void logSupp(s.body.title, s.body.quantity, s.body.unit)
                }
              >
                {done ? "✓ " : "+ "}
                {s.body.title}
                {s.body.quantity !== null
                  ? ` (${s.body.quantity} ${s.body.unit})`
                  : ""}
              </button>
            );
          })}
        </div>
      )}
      <form
        className="uxSuppForm"
        onSubmit={(e) => {
          e.preventDefault();
          const name = suppName.trim();
          if (!name || takenToday.has(name.toLowerCase())) {
            setSuppName("");
            return;
          }
          const parsedQty = Number(suppQty);
          const qty =
            suppQty.trim() && Number.isFinite(parsedQty) && parsedQty > 0
              ? parsedQty
              : 1;
          void logSupp(name, qty, suppUnit).then((ok) => ok && setSuppName(""));
        }}
      >
        <input
          type="text"
          maxLength={120}
          placeholder="Add supplement or med"
          aria-label="Add supplement or medicine"
          value={suppName}
          onChange={(e) => setSuppName(e.target.value)}
        />
        <div className="uxDoseRow">
          <input
            type="number"
            min="0"
            step="any"
            aria-label="Dose quantity"
            value={suppQty}
            onChange={(e) => setSuppQty(e.target.value)}
            className="doseQty"
          />
          <select
            aria-label="Dose unit"
            value={suppUnit}
            onChange={(e) =>
              setSuppUnit(e.target.value as (typeof doseUnits)[number])
            }
            className="doseUnit"
          >
            {doseUnits.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="uxLogBtn"
            disabled={track.busy || !suppName.trim()}
          >
            Log
          </button>
        </div>
      </form>
    </div>
  );
  const hydration = date === day() && (
    <div className="uxBlock">
      <div className="uxWaterRow">
        <div className="uxWaterText">
          <span className="uxLabel">Water</span>
          <b>
            {waterMl}
            {waterTarget ? ` / ${waterTarget}` : ""} ml
          </b>
        </div>
        <div className="uxWaterBtns">
          {[250, 500].map((ml) => (
            <button
              key={ml}
              type="button"
              className="uxChip"
              disabled={track.busy}
              onClick={() => void addWater(ml)}
            >
              +{ml} ml
            </button>
          ))}
        </div>
      </div>
      {waterTarget && waterTarget > 0 ? (
        <div
          className="waterBar"
          role="progressbar"
          aria-label="Water progress"
          aria-valuenow={waterMl}
          aria-valuemin={0}
          aria-valuemax={waterTarget}
        >
          <span style={{ width: `${waterPct}%` }} />
        </div>
      ) : null}
    </div>
  );
  const quickMeals = date === day() && recentFoods.length > 0 && (
    <div className="uxBlock">
      <div className="uxHead">
        <span className="uxLabel">Quick log</span>
      </div>
      <div className="uxChips">
        {recentFoods.map((f) => (
          <button
            key={f.id}
            type="button"
            className="uxChip"
            disabled={track.busy}
            onClick={() => void quickLog(f)}
          >
            Log {f.body.title}
          </button>
        ))}
      </div>
    </div>
  );
  if (!meals.length && date !== day()) return null;
  return (
    <section className="todayMeals" aria-label="Meals">
      <div className="heading">
        <h2>Meals</h2>
        <button onClick={week}>Week</button>
      </div>
      {hydration}
      {supplements}
      {quickMeals}
      {meals.length > 0 && isVegDay(track.home, date) && <p>Vegetarian day.</p>}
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
