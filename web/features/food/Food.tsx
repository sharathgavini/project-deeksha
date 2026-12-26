import { useState, type ReactNode } from "react";
import { nutrients, slots, type Rec } from "../../../src/trackTypes.ts";
import { clockNow } from "../../shared/clock.ts";
import { day, monday, shift, shortDate } from "../../shared/dates.ts";
import { children, type Track } from "../../shared/records.ts";
import { Drawer } from "../../ui/Drawer.tsx";
import { Removed } from "../../ui/RecordForm.tsx";
import { MealDrawer } from "../household/MealDrawer.tsx";
import { SharedWeek } from "../household/SharedWeek.tsx";
import { mealsFor } from "../household/meals.ts";
import { Figures, Known, portionText } from "../nutrition/FoodParts.tsx";
import {
  DrinkForm,
  IntakeForm,
  SupplementForm,
} from "../nutrition/IntakeForms.tsx";
import { totalText } from "../nutrition/ItemFields.tsx";
import { MealForm } from "../nutrition/MealForm.tsx";
import { MealView } from "../nutrition/MealView.tsx";
import { RecipeForm } from "../nutrition/RecipeForm.tsx";
import { RecipeList } from "../nutrition/RecipeList.tsx";
import { RecipeView } from "../nutrition/RecipeView.tsx";
import type { Open } from "../nutrition/foodPanel.ts";
import {
  dayFood,
  doseText,
  drinkText,
  logsOf,
  nutrientNames,
  recent,
  total,
  valueText,
} from "../nutrition/intake.ts";
import { amountText, originOf } from "../nutrition/portions.ts";

const titles = {
  plan: "Planned meal",
  food: "Food",
  drink: "Drink",
  supplement: "Supplement",
  recipes: "Recipes",
  recipeForm: "Recipe",
  intake: "Daily targets",
};
const label = (r: Rec) =>
  "title" in r.body
    ? r.body.title
    : r.kind === "intake"
      ? "Targets from " + shortDate(r.body.from)
      : "";

const eatenText = (body: Rec<"food">["body"]) => {
  const swaps = body.items.filter((i) => i.instead);
  return swaps.length
    ? swaps.map((i) => `${i.name} instead of ${i.instead}`).join(", ")
    : "";
};

const views = ["Day", "Week", "Groceries"] as const;
export default function Food(track: Track) {
  const { records, busy, error, save } = track;
  const [date, go] = useState(day());
  const [view, show] = useState<(typeof views)[number]>("Day");
  const [week, goWeek] = useState(monday(day()));
  const [opened, open] = useState<Open>();
  // Forms opened from a recipe or meal go back to it.
  const [from, back] = useState<Open>();
  const close = () => {
    // Closing it itself gives the focus back to what opened it.
    document.querySelector<HTMLDialogElement>(".drawer[open]")?.close();
    open(undefined);
    back(undefined);
  };
  const shared = mealsFor(track.home);
  const isShared = (id: string) => shared.some((m) => m.id === id);
  const food = dayFood(records, date, shared);
  const target = food.target?.body;
  const today = date === day();
  const logged = date <= day();
  const again = (r: Rec<"drink"> | Rec<"supplement">) =>
    save([
      {
        ...r,
        id: crypto.randomUUID(),
        body: { ...r.body, day: date, time: today ? clockNow() : "", note: "" },
      } as Rec,
    ]);
  const quick = (kind: "drink" | "supplement") => {
    const taken = new Set(
      (kind === "supplement" ? food.supplements : []).map((s) =>
        s.body.title.toLowerCase(),
      ),
    );
    const list = (
      recent(records, kind) as (Rec<"drink"> | Rec<"supplement">)[]
    ).filter((r) => !taken.has(r.body.title.toLowerCase()));
    return (
      logged &&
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
  };
  const ml = (v: number) => v + " ml";
  const mg = (["sodium", "potassium", "magnesium"] as const)
    .filter((key) => food[key].value !== null)
    .map((key) => {
      const { value, missing } = food[key];
      return `${key[0].toUpperCase() + key.slice(1)} ${value} mg${missing ? `, recorded in ${food.drinks.length - missing} of ${food.drinks.length}` : ""}`;
    });
  const form = { ...track, date: logged ? date : day() };
  const recipe =
    opened?.name === "recipe"
      ? children(records, "recipe").find((r) => r.id === opened.id)
      : undefined;
  const meal =
    opened?.name === "meal"
      ? children(records, "meal").find((r) => r.id === opened.id)
      : undefined;
  const record =
    meal ?? (opened && "record" in opened ? opened.record : undefined);
  const into = (next: Open) => {
    back(opened);
    open(next);
  };
  const leave = () => {
    open(from);
    back(undefined);
  };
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
      <div className="foodDay">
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
              <button
                aria-haspopup="dialog"
                onClick={() => open({ name: "plan" })}
              >
                + Plan meal
              </button>
            </div>
          </div>
          {!food.meals.length && !food.foods.length && (
            <p>{logged ? "Nothing planned or logged." : "Nothing planned."}</p>
          )}
          {slots.map((slot) => {
            const meals = food.meals.filter((m) => m.body.slot === slot);
            const foods = food.foods.filter((f) => f.body.slot === slot);
            if (!meals.length && !foods.length) return null;
            return (
              <div className="slot" key={slot}>
                <h4>{slot}</h4>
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
                        {eatenText(f.body) && (
                          <small>{eatenText(f.body)}</small>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </section>
        <section aria-label="Day totals">
          <div className="bar">
            <h3>Day totals</h3>
            <button
              aria-haspopup="dialog"
              onClick={() => open({ name: "intake" })}
            >
              {target ? "Change targets" : "Set targets"}
            </button>
          </div>
          <Figures
            name="Day totals"
            heads={["Target", "Planned", "Eaten"]}
            rows={[
              ...nutrients.map((n): [string, ReactNode[]] => [
                nutrientNames[n],
                [
                  target && target[n] !== null
                    ? valueText(n, target[n])
                    : "Not set",
                  <Known sum={food.planned[n]} text={(v) => valueText(n, v)} />,
                  <Known sum={food.eaten[n]} text={(v) => valueText(n, v)} />,
                ],
              ]),
              [
                "Drinks",
                [
                  target && target.water !== null
                    ? ml(target.water)
                    : "Not set",
                  "–",
                  <Known sum={food.water} text={ml} />,
                ],
              ],
            ]}
          />
          <p className="note">
            Missing counts entries without that value. They are never added as
            zero.
          </p>
        </section>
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
          {quick("drink")}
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
          {quick("supplement")}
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
      </div>
      <Removed
        items={removed}
        busy={busy}
        label={label}
        restore={(r) => save([r])}
      />
      <section className="week" aria-label="Last 7 days">
        <h3>Last 7 days</h3>
        {Array.from({ length: 7 }, (_, i) => shift(day(), -i)).map((d) => {
          const { foods, eaten, water } = dayFood(records, d);
          return (
            <button
              className="card"
              key={d}
              aria-current={d === date ? "date" : undefined}
              onClick={() => {
                go(d);
                scrollTo(0, 0);
              }}
            >
              {shortDate(d)}
              <small>
                {foods.length ? totalText(eaten) : "No food logged"}
              </small>
              <small>
                {water.value === null
                  ? "No drinks logged"
                  : water.value + " ml drunk"}
              </small>
            </button>
          );
        })}
      </section>
      {opened?.name === "shared" ? (
        <MealDrawer {...track} id={opened.id} close={close} />
      ) : (
        opened && (
          <Drawer
            title={
              recipe?.body.title ??
              meal?.body.title ??
              titles[opened.name as keyof typeof titles] ??
              ""
            }
            subtitle={
              meal
                ? [meal.body.slot, shortDate(meal.body.day), meal.body.time]
                    .filter(Boolean)
                    .join(" · ")
                : "Food"
            }
            onClose={close}
          >
            {error && ["recipes", "recipe", "meal"].includes(opened.name) && (
              <p role="alert">{error}</p>
            )}
            {opened.name === "recipes" ? (
              <RecipeList {...track} open={open} />
            ) : recipe ? (
              <>
                <RecipeView
                  key={recipe.id}
                  {...track}
                  recipe={recipe}
                  edit={() => into({ name: "recipeForm", record: recipe })}
                  chosen={
                    opened.name === "recipe" ? opened.portions : undefined
                  }
                  use={(kind, portions) => {
                    back({ name: "recipe", id: recipe.id, portions });
                    open({
                      name: kind === "meal" ? "plan" : "food",
                      source: recipe,
                      portions,
                    } as Open);
                  }}
                />
                <button onClick={() => open({ name: "recipes" })}>
                  All recipes
                </button>
              </>
            ) : meal ? (
              <MealView
                meal={meal}
                logs={logsOf(records, meal.id, meal.body.day)}
                open={into}
              />
            ) : opened.name === "recipeForm" ? (
              <RecipeForm
                {...track}
                record={opened.record}
                done={from ? leave : () => open({ name: "recipes" })}
                cancel={from ? leave : () => open({ name: "recipes" })}
              />
            ) : opened.name === "plan" || opened.name === "food" ? (
              <MealForm
                {...form}
                date={opened.name === "plan" ? date : form.date}
                kind={opened.name === "plan" ? "meal" : "food"}
                record={opened.record}
                source={opened.source}
                chosen={opened.portions}
                dish={opened.name === "food" ? opened.dish : undefined}
                done={from?.name === "meal" ? leave : close}
                cancel={from ? leave : close}
              />
            ) : opened.name === "drink" ? (
              <DrinkForm
                {...form}
                record={opened.record}
                done={close}
                cancel={close}
              />
            ) : opened.name === "supplement" ? (
              <SupplementForm
                {...form}
                record={opened.record}
                done={close}
                cancel={close}
              />
            ) : opened.name === "intake" ? (
              <>
                <p>
                  {food.target
                    ? `${shortDate(date)} uses the targets from ${shortDate(food.target.body.from)}.`
                    : `No targets on ${shortDate(date)} yet.`}{" "}
                  Targets count from their start date. Earlier days keep the
                  ones they had.
                </p>
                <IntakeForm
                  {...track}
                  date={date}
                  record={food.target}
                  done={close}
                  cancel={close}
                />
                <Removed
                  items={children(records, "intake")}
                  busy={busy}
                  label={label}
                  restore={(r) => save([r])}
                />
              </>
            ) : null}
            {record && record.kind !== "recipe" && opened.name !== "plan" && (
              <button
                disabled={busy}
                onClick={() =>
                  save(
                    [{ ...record, archived: true }],
                    from?.name === "meal" ? leave : close,
                  )
                }
              >
                Archive {record.kind === "meal" ? "planned meal" : record.kind}
              </button>
            )}
            {opened.name === "intake" && food.target && (
              <button
                disabled={busy}
                onClick={() =>
                  save([{ ...food.target!, archived: true }], close)
                }
              >
                Archive targets from {shortDate(food.target.body.from)}
              </button>
            )}
          </Drawer>
        )
      )}
    </>
  );
}
