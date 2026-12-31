import type { Rec } from "../../../src/contracts/records.ts";
import { day } from "../../shared/dates.ts";
import { Notes } from "../../ui/RecordForm.tsx";
import { Compared, Items, portionText } from "./FoodParts.tsx";
import type { Open } from "./foodPanel.ts";
import { totalOf } from "./intake.ts";

export function MealView({
  meal,
  logs,
  open,
  ate,
}: {
  // Logs it as planned.
  ate: () => void;
  meal: Rec<"meal">;
  logs: Rec<"food">[];
  open: (what: Open) => void;
}) {
  const b = meal.body;
  const planned = totalOf([b]);
  const eaten = totalOf(logs.map((l) => l.body));
  return (
    <>
      <p>Planned: {portionText(b.portions)}</p>
      <div className="actions">
        {b.day <= day() && (
          <>
            {!logs.length && (
              <button className="primary" onClick={ate}>
                Log food
              </button>
            )}
            <button onClick={() => open({ name: "food", source: meal })}>
              {logs.length ? "Log more" : "Log with changes"}
            </button>
          </>
        )}
        <button onClick={() => open({ name: "plan", record: meal })}>
          Edit plan
        </button>
      </div>
      {b.note && <p className="note">{b.note}</p>}
      <section aria-label="Planned food">
        <h3>Planned</h3>
        <Items items={b.items} />
      </section>
      <section aria-label="Eaten food">
        <h3>Eaten</h3>
        {!logs.length && <p>Not logged</p>}
        {logs.map((l) => (
          <div key={l.id}>
            <p>
              {portionText(l.body.portions)}
              {l.body.time && " at " + l.body.time}
            </p>
            <Items items={l.body.items} />
            {l.body.note && <p className="note">{l.body.note}</p>}
            <div className="actions">
              <button onClick={() => open({ name: "food", record: l })}>
                Edit food
              </button>
            </div>
          </div>
        ))}
      </section>
      <section aria-label="Planned against eaten">
        <h3>Nutrition</h3>
        <Compared planned={planned} eaten={eaten} />
      </section>
      <Notes items={[["Instructions", b.steps]]} />
    </>
  );
}
