import { useState } from "react";
import { mealOf } from "../../../src/contracts/meals.ts";
import {
  doseUnits,
  suppKinds,
  type SuppKind,
} from "../../../src/contracts/nutrition.ts";
import { mealsUsed } from "../../shared/meals.ts";
import { children, type Track } from "../../shared/records.ts";
import { day } from "../../shared/dates.ts";
import { isVegDay } from "../../shared/vegDays.ts";
import { portionText } from "../nutrition/FoodParts.tsx";
import { VegDot } from "../nutrition/VegDot.tsx";
import { MealLog } from "../nutrition/MealLog.tsx";
import { logsOf, onDay } from "../nutrition/intake.ts";
import { MealDrawer } from "./MealDrawer.tsx";
import { mealsFor } from "./meals.ts";
import { ownRepeated } from "./ownMeals.ts";
import "./todayMeals.css";

function liters(ml: number) {
  return Number((ml / 1000).toFixed(2)) + " L";
}

function WaterIcon() {
  return (
    <svg
      className="uxWaterIcon"
      width="19"
      height="19"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 2.5s6.5 7 6.5 11.8a6.5 6.5 0 0 1-13 0C5.5 9.5 12 2.5 12 2.5z" />
    </svg>
  );
}

function DoseIcon({ unit }: { unit: (typeof doseUnits)[number] }) {
  return (
    <svg
      className="uxDoseIcon"
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {unit === "tablet" ? (
        <>
          <circle cx="12" cy="12" r="7.5" />
          <line x1="7" y1="12" x2="17" y2="12" />
        </>
      ) : unit === "capsule" ? (
        <>
          <rect
            x="5"
            y="8"
            width="14"
            height="8"
            rx="4"
            transform="rotate(-45 12 12)"
          />
          <line x1="9.2" y1="9.2" x2="14.8" y2="14.8" />
        </>
      ) : unit === "sachet" ? (
        <>
          <rect x="6" y="4" width="12" height="16" rx="2" />
          <line x1="6" y1="8" x2="18" y2="8" />
          <line x1="9" y1="13" x2="15" y2="13" />
        </>
      ) : unit === "syrup" || unit === "ml" ? (
        <>
          <rect x="8" y="8" width="8" height="12" rx="2" />
          <path d="M10 8V5h4v3" />
          <line x1="8" y1="14" x2="16" y2="14" />
        </>
      ) : unit === "drop" || unit === "IU" ? (
        <path d="M12 3s6 6.6 6 11a6 6 0 0 1-12 0c0-4.4 6-11 6-11z" />
      ) : (
        <>
          <path d="M5 11h14l-1.5 7a2 2 0 0 1-2 1.5h-7a2 2 0 0 1-2-1.5z" />
          <line x1="12" y1="5" x2="12" y2="11" />
        </>
      )}
    </svg>
  );
}

// Daily hydration, supplements/meds, and planned meals for a day.
export default function TodayMeals({
  date,
  week,
  ...track
}: Track & { date: string; week: () => void }) {
  const [opened, open] = useState<string>();
  const [suppOpen, setSuppOpen] = useState(false);
  const [showDoneSupps, setShowDoneSupps] = useState(false);
  const [justAddedWater, setJustAddedWater] = useState(false);
  const [suppName, setSuppName] = useState("");
  const [suppQty, setSuppQty] = useState("1");
  const [suppUnit, setSuppUnit] =
    useState<(typeof doseUnits)[number]>("tablet");
  const [suppKind, setSuppKind] = useState<SuppKind>("supplement");
  const isToday = date === day();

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
  const drinksToday = onDay(track.records, "drink", date);
  const waterToday = drinksToday.filter(
    (d) => d.body.title.trim().toLowerCase() === "water" && d.body.ml,
  );
  const waterMl = drinksToday.reduce((sum, d) => sum + (d.body.ml ?? 0), 0);
  const undoWater = () => {
    const last = waterToday.at(-1);
    if (!last) return;
    setJustAddedWater(false);
    void track.save([{ ...last, archived: true }]);
  };
  const waterTarget = children(track.records, "intake")
    .filter((i) => i.body.from <= date && i.body.water !== null)
    .sort((a, b) => a.body.from.localeCompare(b.body.from))
    .at(-1)?.body.water;
  const waterPct =
    waterTarget && waterTarget > 0
      ? Math.min(100, Math.round((waterMl / waterTarget) * 100))
      : 0;
  const addWater = (ml: number) =>
    track
      .save([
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
      ])
      .then((ok) => {
        if (ok) setJustAddedWater(true);
      });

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

  const suppsToday = onDay(track.records, "supplement", date);
  const takenMap = new Map(
    suppsToday.map((s) => [s.body.title.trim().toLowerCase(), s]),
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
    .slice(0, 12);
  const doneSuppsCount = recentSupps.filter((s) =>
    takenMap.has(s.body.title.trim().toLowerCase()),
  ).length;
  const allSuppsDone =
    recentSupps.length > 0 && doneSuppsCount === recentSupps.length;
  const showSuppList =
    recentSupps.length > 0 && (!allSuppsDone || showDoneSupps || suppOpen);

  const logSupp = (
    title: string,
    quantity: number | null = 1,
    unit: (typeof recentSupps)[number]["body"]["unit"] = "tablet",
    kind: SuppKind = "supplement",
  ) =>
    track.save([
      {
        kind: "supplement",
        id: crypto.randomUUID(),
        parent: null,
        archived: false,
        body: { day: date, time: "", title, quantity, unit, kind, note: "" },
      },
    ]);
  const toggleSupp = (s: (typeof recentSupps)[number]) => {
    const existing = takenMap.get(s.body.title.trim().toLowerCase());
    if (existing) return track.save([{ ...existing, archived: true }]);
    return logSupp(
      s.body.title,
      s.body.quantity,
      s.body.unit,
      s.body.kind ?? "supplement",
    );
  };

  if (!meals.length && !isToday) return null;
  return (
    <>
      {isToday && (
        <section className="dailyCard" aria-label="Daily">
          <div className="heading">
            <h2>Daily</h2>
          </div>
          <div className="dailyBox">
            <div className="uxWaterBlock">
              <div className="uxWaterRow">
                <div className="uxWaterLeft">
                  <WaterIcon />
                  <div className="uxWaterText">
                    <b>
                      {waterTarget
                        ? `${liters(waterMl)} / ${liters(waterTarget)}`
                        : liters(waterMl)}
                    </b>
                    <span className="uxWaterLabel">Water</span>
                  </div>
                </div>
                <div className="uxWaterBtns">
                  {[100, 200].map((ml) => (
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
                  {justAddedWater && waterToday.length > 0 && (
                    <button
                      type="button"
                      className="uxQuietBtn"
                      aria-label="Undo last water"
                      disabled={track.busy}
                      onClick={undoWater}
                    >
                      Undo
                    </button>
                  )}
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

            <div className="uxSuppBlock">
              <div className="uxHead">
                <span className="uxLabel">
                  {allSuppsDone && (
                    <span className="uxDoneDot" aria-hidden="true">
                      ✓
                    </span>
                  )}
                  Supplements &amp; meds
                  {recentSupps.length > 0 &&
                    ` · ${doneSuppsCount}/${recentSupps.length}`}
                </span>
                <div className="uxHeadActs">
                  {allSuppsDone && !suppOpen && (
                    <button
                      type="button"
                      className="uxQuietBtn"
                      aria-expanded={showDoneSupps}
                      onClick={() => setShowDoneSupps((v) => !v)}
                    >
                      {showDoneSupps ? "Hide" : "Show"}
                    </button>
                  )}
                  <button
                    type="button"
                    className="uxTextBtn"
                    aria-expanded={suppOpen}
                    onClick={() => setSuppOpen((v) => !v)}
                  >
                    {suppOpen ? "Done" : "+ Add"}
                  </button>
                </div>
              </div>

              {showSuppList ? (
                <ul className="uxSuppList">
                  {recentSupps.map((s) => {
                    const done = takenMap.has(
                      s.body.title.trim().toLowerCase(),
                    );
                    return (
                      <li key={s.id} className={done ? "done" : undefined}>
                        <label className="uxSuppRow">
                          <input
                            type="checkbox"
                            checked={done}
                            disabled={track.busy}
                            onChange={() => void toggleSupp(s)}
                          />
                          <DoseIcon unit={s.body.unit} />
                          <span className="uxSuppMeta">
                            <span className="uxSuppName">{s.body.title}</span>
                            <small className="uxSuppKind">
                              {s.body.kind === "medicine"
                                ? "Medicine"
                                : "Supplement"}
                            </small>
                          </span>
                          {s.body.quantity !== null && (
                            <small className="uxSuppDose">
                              {s.body.quantity} {s.body.unit}
                            </small>
                          )}
                        </label>
                      </li>
                    );
                  })}
                </ul>
              ) : recentSupps.length === 0 && !suppOpen ? (
                <p className="uxEmpty">
                  Tap + Add to set up daily supplements or meds.
                </p>
              ) : null}

              {suppOpen && (
                <form
                  className="uxSuppForm"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const name = suppName.trim();
                    if (!name || takenMap.has(name.toLowerCase())) {
                      setSuppName("");
                      return;
                    }
                    const parsedQty = Number(suppQty);
                    const qty =
                      suppQty.trim() &&
                      Number.isFinite(parsedQty) &&
                      parsedQty > 0
                        ? parsedQty
                        : 1;
                    void logSupp(name, qty, suppUnit, suppKind).then((ok) => {
                      if (!ok) return;
                      setSuppName("");
                      setSuppOpen(false);
                    });
                  }}
                >
                  <div
                    className="uxKindRow"
                    role="group"
                    aria-label="Entry type"
                  >
                    {suppKinds.map((k) => (
                      <button
                        key={k}
                        type="button"
                        className={
                          suppKind === k ? "uxKindBtn active" : "uxKindBtn"
                        }
                        aria-pressed={suppKind === k}
                        onClick={() => setSuppKind(k)}
                      >
                        {k === "medicine" ? "Medicine" : "Supplement"}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    autoFocus
                    maxLength={120}
                    placeholder="Name (e.g. Creatine, Vitamin D)"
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
                        setSuppUnit(
                          e.target.value as (typeof doseUnits)[number],
                        )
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
                      Save
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </section>
      )}

      {(meals.length > 0 || (isToday && recentFoods.length > 0)) && (
        <section className="todayMeals" aria-label="Meals">
          <div className="heading">
            <h2>Meals</h2>
            <button onClick={week}>Week</button>
          </div>
          {meals.length > 0 && isVegDay(track.home, date) && (
            <p>Vegetarian day.</p>
          )}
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
          {isToday && recentFoods.length > 0 && (
            <div className="uxRecentRow">
              <span className="uxRecentLabel">Recent:</span>
              <div className="uxChips">
                {recentFoods.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    className="uxChip"
                    disabled={track.busy}
                    onClick={() => void quickLog(f)}
                  >
                    + {f.body.title}
                  </button>
                ))}
              </div>
            </div>
          )}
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
      )}
    </>
  );
}
