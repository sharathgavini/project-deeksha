import { useState, type FormEvent } from "react";
import { day } from "./plan";
import { Field } from "./ui/Controls";
import { Drawer } from "./ui/Drawer";
import "./health.css";

export type Meal = {
  id: string;
  time: string;
  meal: string;
  food: string;
  quantity: number;
  unit: string;
};
const samples: Meal[] = [
  {
    id: "1",
    time: "07:45",
    meal: "Breakfast",
    food: "Rolled oats",
    quantity: 60,
    unit: "g",
  },
  {
    id: "2",
    time: "10:30",
    meal: "Snack",
    food: "Banana",
    quantity: 1,
    unit: "piece",
  },
  {
    id: "3",
    time: "13:00",
    meal: "Lunch",
    food: "Rice and dal",
    quantity: 1.5,
    unit: "cups",
  },
];
const rides = [16, 24, null, 0, 32, 18, 26];
const measured = rides.filter((v) => v !== null);
const total = measured.reduce((sum, v) => sum + v, 0);
const maximum = Math.max(1, ...measured);

function DistanceTrend() {
  return (
    <section aria-label="Cycling distance">
      <h2>Cycling distance</h2>
      <p className="distance">
        {total} <span>km</span>
      </p>
      <small>Last 7 days · {measured.length} days recorded</small>
      <ol className="trend">
        {rides.map((km, i) => {
          const date = day(i - 6);
          return (
            <li key={date}>
              <time dateTime={date}>
                {i === 6
                  ? "Today"
                  : new Date(date).toLocaleDateString("en-IN", {
                      weekday: "short",
                      timeZone: "UTC",
                    })}
              </time>
              <span>{km === null ? "Not logged" : km + " km"}</span>
              <svg
                aria-hidden="true"
                viewBox="0 0 24 100"
                preserveAspectRatio="none"
              >
                {km === null ? (
                  <path
                    d="M12 0V100"
                    stroke="currentColor"
                    strokeDasharray="3 5"
                  />
                ) : (
                  <rect
                    x="0"
                    y={100 - (km / maximum) * 100}
                    width="24"
                    height={(km / maximum) * 100}
                    rx="3"
                    fill="currentColor"
                  />
                )}
              </svg>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function MealForm({ onLog }: { onLog: (meal: Meal) => void }) {
  const [error, setError] = useState("");
  function save(e: FormEvent<HTMLFormElement>) {
    const fields = new FormData(e.currentTarget);
    const value = (key: string) => String(fields.get(key) ?? "").trim();
    const quantity = Number(value("quantity"));
    if (
      !value("food") ||
      !value("time") ||
      !Number.isFinite(quantity) ||
      quantity <= 0
    ) {
      e.preventDefault();
      setError("Enter a time, a food and a quantity greater than zero.");
      return;
    }
    onLog({
      id: crypto.randomUUID(),
      food: value("food"),
      time: value("time"),
      meal: value("meal"),
      quantity,
      unit: value("unit"),
    });
  }
  return (
    <form
      className="mealForm"
      method="dialog"
      onSubmit={save}
      onChange={() => setError("")}
      noValidate
    >
      <Field label="Meal">
        <select name="meal">
          {["Breakfast", "Lunch", "Dinner", "Snack"].map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
      </Field>
      <Field label="Time (IST)">
        <input
          type="time"
          name="time"
          required
          defaultValue={new Date().toLocaleTimeString("en-GB", {
            hour: "2-digit",
            minute: "2-digit",
            timeZone: "Asia/Kolkata",
          })}
        />
      </Field>
      <Field label="Food">
        <input name="food" required maxLength={120} />
      </Field>
      <Field label="Quantity">
        <input
          name="quantity"
          required
          type="number"
          inputMode="decimal"
          step="any"
          min="0"
        />
      </Field>
      <Field label="Unit">
        <select name="unit">
          {[
            "g",
            "kg",
            "ml",
            "L",
            "cup",
            "cups",
            "piece",
            "pieces",
            "serving",
            "servings",
          ].map((u) => (
            <option key={u}>{u}</option>
          ))}
        </select>
      </Field>
      {error && <p role="alert">{error}</p>}
      <button className="primary">Save meal</button>
    </form>
  );
}

export default function Health({
  meals,
  onLog,
}: {
  meals: Meal[];
  onLog: (meal: Meal) => void;
}) {
  const [open, setOpen] = useState(false);
  const log = [...samples, ...meals].sort((a, b) =>
    a.time.localeCompare(b.time),
  );
  return (
    <div className="health">
      <div className="overview">
        <section>
          <h2>
            Today <small>Demo</small>
          </h2>
          <dl>
            {[
              [
                "Cycling",
                rides.at(-1) == null ? "Not logged" : rides.at(-1) + " km",
              ],
              ["Sleep", "7 h 20 min"],
              ["Strength training", "0 sets"],
              ["Weight", "Not logged"],
              ["Water", "1.8 L"],
            ].map(([name, value]) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </section>
        <DistanceTrend />
      </div>
      <section aria-label="Meal log">
        <div className="mealHeading">
          <h2>Meal log</h2>
          <button aria-haspopup="dialog" onClick={() => setOpen(true)}>
            <span aria-hidden="true">+ </span>Log meal
          </button>
        </div>
        <ul>
          {log.map((m) => (
            <li key={m.id}>
              <time>{m.time}</time>
              <div>
                {m.food}
                <small>{m.meal}</small>
              </div>
              <strong>
                {m.quantity} {m.unit}
              </strong>
            </li>
          ))}
        </ul>
      </section>
      {open && (
        <Drawer
          title="Log meal"
          subtitle="Today · Demo entries reset on refresh"
          onClose={() => setOpen(false)}
        >
          <MealForm onLog={onLog} />
        </Drawer>
      )}
    </div>
  );
}
