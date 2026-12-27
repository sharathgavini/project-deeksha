import type { Rec } from "../../../src/contracts/records.ts";
import { clockNow } from "../../shared/clock.ts";
import { day } from "../../shared/dates.ts";
import { useAccountFacts } from "../../shared/history.ts";
import type { Track } from "../../shared/records.ts";
import type { Open } from "../nutrition/foodPanel.ts";
import {
  doseText,
  drinkText,
  recent,
  type dayFood,
} from "../nutrition/intake.ts";

type Props = Pick<Track, "records" | "busy" | "save"> & {
  food: ReturnType<typeof dayFood>;
  date: string;
  open: (panel: Open) => void;
};

// Buttons that log a recent drink or supplement again on this day.
function LogAgain({
  kind,
  food,
  date,
  records,
  busy,
  save,
}: Props & { kind: "drink" | "supplement" }) {
  const today = date === day();
  const { suggested } = useAccountFacts();
  const again = (r: Rec<"drink"> | Rec<"supplement">) =>
    save([
      {
        ...r,
        id: crypto.randomUUID(),
        body: { ...r.body, day: date, time: today ? clockNow() : "", note: "" },
      } as Rec,
    ]);
  const taken = new Set(
    (kind === "supplement" ? food.supplements : []).map((s) =>
      s.body.title.toLowerCase(),
    ),
  );
  const list = (
    (kind === "drink"
      ? recent(records, kind, 4, suggested.drinks)
      : recent(records, kind, 4, suggested.supplements)) as (
      Rec<"drink"> | Rec<"supplement">
    )[]
  ).filter((r) => !taken.has(r.body.title.toLowerCase()));
  return (
    date <= day() &&
    list.length > 0 && (
      <div className="again" role="group" aria-label={`Log ${kind} again`}>
        {list.map((r) => {
          const text = [
            r.body.title,
            r.kind === "drink" ? drinkText(r.body) : doseText(r.body),
          ]
            .filter(Boolean)
            .join(" · ");
          return (
            <button
              key={r.id}
              disabled={busy}
              aria-label={"Log again: " + text}
              onClick={() => again(r)}
            >
              + {text}
            </button>
          );
        })}
      </div>
    )
  );
}

export function DayDrinks(props: Props) {
  const { food, date, open } = props;
  const logged = date <= day();
  const mg = (["sodium", "potassium", "magnesium"] as const)
    .filter((key) => food[key].value !== null)
    .map((key) => {
      const { value, missing } = food[key];
      return `${key[0].toUpperCase() + key.slice(1)} ${value} mg${missing ? `, recorded in ${food.drinks.length - missing} of ${food.drinks.length}` : ""}`;
    });
  return (
    <section aria-label="Drinks and electrolytes">
      <div className="bar">
        <h3>Drinks and electrolytes</h3>
        {logged && (
          <button
            aria-haspopup="dialog"
            onClick={() => open({ name: "drink" })}
          >
            + Log drink
          </button>
        )}
      </div>
      {mg.length > 0 && <p>{mg.join(". ")}.</p>}
      <LogAgain {...props} kind="drink" />
      {!food.drinks.length && <p>Nothing logged.</p>}
      {food.drinks.map((r) => (
        <button
          className="card"
          key={r.id}
          aria-haspopup="dialog"
          onClick={() => open({ name: "drink", record: r })}
        >
          {r.body.title}
          <small>
            {[r.body.time, drinkText(r.body)].filter(Boolean).join(" · ")}
          </small>
        </button>
      ))}
    </section>
  );
}

export function DaySupplements(props: Props) {
  const { food, date, open } = props;
  const logged = date <= day();
  return (
    <section aria-label="Supplements">
      <div className="bar">
        <h3>Supplements</h3>
        {logged && (
          <button
            aria-haspopup="dialog"
            onClick={() => open({ name: "supplement" })}
          >
            + Log supplement
          </button>
        )}
      </div>
      <LogAgain {...props} kind="supplement" />
      {!food.supplements.length && <p>Nothing logged.</p>}
      {food.supplements.map((r) => (
        <button
          className="card"
          key={r.id}
          aria-haspopup="dialog"
          onClick={() => open({ name: "supplement", record: r })}
        >
          {r.body.title}
          <small>
            {[r.body.time, doseText(r.body) || "No quantity"]
              .filter(Boolean)
              .join(" · ")}
          </small>
        </button>
      ))}
    </section>
  );
}
