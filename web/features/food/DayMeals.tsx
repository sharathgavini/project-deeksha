import type { Home } from "../../../src/contracts/household.ts";
import { mealOf } from "../../../src/contracts/meals.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import { mealsUsed } from "../../shared/meals.ts";
import { portionText } from "../nutrition/FoodParts.tsx";
import type { Open } from "../nutrition/foodPanel.ts";
import { logsOf, total, valueText, type dayFood } from "../nutrition/intake.ts";
import { amountText, originOf } from "../nutrition/portions.ts";

const eatenText = (body: Rec<"food">["body"]) => {
  const swaps = body.items.filter((i) => i.instead);
  return swaps.length
    ? swaps.map((i) => `${i.name} instead of ${i.instead}`).join(", ")
    : "";
};

// Planned and eaten meals of one day. Logging is offered up to today.
export function DayMeals({
  food,
  home,
  records,
  logged,
  isShared,
  open,
}: {
  food: ReturnType<typeof dayFood>;
  home: Home | null;
  records: Rec[];
  logged: boolean;
  isShared: (id: string) => boolean;
  open: (panel: Open) => void;
}) {
  return (
    <section aria-label="Meals">
      <div className="bar">
        <h3>Meals</h3>
        <div className="actions">
          {logged && (
            <button
              aria-haspopup="dialog"
              onClick={() => open({ name: "food" })}
            >
              + Log food
            </button>
          )}
          <button aria-haspopup="dialog" onClick={() => open({ name: "plan" })}>
            + Plan meal
          </button>
        </div>
      </div>
      {!food.meals.length && !food.foods.length && (
        <p>{logged ? "Nothing planned or logged." : "Nothing planned."}</p>
      )}
      {mealsUsed(
        home,
        [...food.meals, ...food.foods].map((r) => r.body),
      ).map(({ id, name }) => {
        const meals = food.meals.filter((m) => mealOf(m.body) === id);
        const foods = food.foods.filter((f) => mealOf(f.body) === id);
        return (
          <div className="slot" key={id}>
            <h4>{name}</h4>
            {meals.map((m) => (
              <div className="foodCard" key={m.id}>
                <button
                  className="card"
                  aria-haspopup="dialog"
                  onClick={() =>
                    open({
                      name: isShared(m.id) ? "shared" : "meal",
                      id: m.id,
                    })
                  }
                >
                  {m.body.title}
                  <small>
                    {[
                      isShared(m.id) ? "Planned together" : "Planned",
                      m.body.time,
                      portionText(m.body.portions),
                      logged &&
                        !logsOf(records, m.id, m.body.day).length &&
                        "Not logged",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </small>
                </button>
                {logged && !logsOf(records, m.id, m.body.day).length && (
                  <button
                    aria-label={"Log " + m.body.title}
                    aria-haspopup="dialog"
                    onClick={() =>
                      open({
                        name: "food",
                        source: m,
                        dish: isShared(m.id) ? m.id : undefined,
                      })
                    }
                  >
                    Log
                  </button>
                )}
              </div>
            ))}
            {foods.map((f) => {
              const kcal = total(f.body.items).kcal;
              return (
                <div className="foodCard" key={f.id}>
                  <button
                    className="card"
                    aria-haspopup="dialog"
                    onClick={() => open({ name: "food", record: f })}
                  >
                    {f.body.title}
                    <small className="ate">
                      {[
                        "Eaten",
                        f.body.time,
                        originOf(f) !== "typed"
                          ? portionText(f.body.portions)
                          : f.body.items.length === 1 &&
                            amountText(f.body.items[0]),
                        kcal.value === null
                          ? "calories unknown"
                          : (kcal.missing ? "at least " : "") +
                            valueText("kcal", kcal.value),
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </small>
                    {eatenText(f.body) && <small>{eatenText(f.body)}</small>}
                  </button>
                </div>
              );
            })}
          </div>
        );
      })}
    </section>
  );
}
