import { useState, type ReactNode } from "react";
import { day } from "./plan";
import { Drawer } from "./ui/Drawer";
import { Field } from "./ui/Controls";
import { DemoIcon, useReducedMotion } from "./ui/Demonstration";
import { preview } from "./ui/StepIcon";
import { Notes, Removed, shortDate } from "./ui/Records";
import {
  active,
  children,
  nutrients,
  slots,
  type Eaten,
  type Rec,
  type Track,
} from "./track";
import {
  amountText,
  compare,
  dayFood,
  doseText,
  drinkText,
  nutrientNames,
  portionsOf,
  recent,
  total,
  valueText,
  type Sum,
} from "./nutrition";
import {
  DrinkForm,
  IntakeForm,
  MealForm,
  RecipeForm,
  SupplementForm,
  clockNow,
  totalText,
} from "./FoodForms";
import { shift } from "./week";
import "./nutrition.css";

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const portionText = (n: number) => plural(n, "portion");

function Known({ sum, text }: { sum: Sum; text: (value: number) => string }) {
  if (sum.value === null) return sum.missing ? "Unknown" : "–";
  return (
    <>
      {text(sum.value)}
      {sum.missing > 0 && <small>{sum.missing} missing</small>}
    </>
  );
}
function Figures({
  name,
  heads,
  rows,
}: {
  name: string;
  heads: string[];
  rows: [string, ReactNode[]][];
}) {
  return (
    <table className="figures" aria-label={name}>
      <thead>
        <tr>
          <td />
          {heads.map((h) => (
            <th scope="col" key={h}>
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map(([label, cells]) => (
          <tr key={label}>
            <th scope="row">{label}</th>
            {cells.map((c, i) => (
              <td key={i}>{c}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
const Items = ({ items }: { items: Eaten[] }) => (
  <ul className="foodItems">
    {items.map((item, i) => (
      <li key={i}>
        <span>
          {item.name}
          {item.instead && <small>Instead of {item.instead}</small>}
        </span>
        <span>{amountText(item) || "No quantity"}</span>
      </li>
    ))}
  </ul>
);

function RecipeView({
  recipe,
  media,
  busy,
  save,
  chosen,
  edit,
  use,
}: Track & {
  recipe: Rec<"recipe">;
  // Portions picked here before, when a form comes back.
  chosen?: number;
  edit: () => void;
  use: (kind: "meal" | "food", portions?: number) => void;
}) {
  const b = recipe.body;
  const [picked, pick] = useState(chosen !== undefined);
  const [portions, setPortions] = useState(String(chosen ?? b.servings));
  const [playing, play] = useState(true);
  const still = useReducedMotion();
  const wanted = Number(portions) > 0 ? Number(portions) : b.servings;
  // Until portions are picked this shows the whole recipe, and a meal is one.
  const take =
    picked && wanted >= 0.05 && wanted <= 100 && Number(portions) === wanted
      ? wanted
      : undefined;
  const items = portionsOf(b, wanted);
  const [all, one] = [total(items), total(portionsOf(b, 1))];
  return (
    <>
      <p>
        {[
          "Makes " + plural(b.servings, "serving"),
          b.prep && b.prep + " min prep",
          b.cook && b.cook + " min cooking",
          b.diet,
        ]
          .filter(Boolean)
          .join(" · ")}
      </p>
      <div className="actions">
        {active(recipe) && (
          <>
            <button className="primary" onClick={() => use("food", take)}>
              Log this
            </button>
            <button onClick={() => use("meal", take)}>Plan this</button>
          </>
        )}
        <button onClick={edit}>Edit recipe</button>
      </div>
      <div className="portions">
        <Field label="Portions">
          <input
            type="number"
            inputMode="decimal"
            min="0.05"
            max="100"
            step="any"
            value={portions}
            onChange={(e) => {
              setPortions(e.target.value);
              pick(true);
            }}
          />
        </Field>
      </div>
      <section aria-label="Ingredients">
        <h3>Ingredients for {portionText(wanted)}</h3>
        <Items items={items} />
      </section>
      <section aria-label="Nutrition">
        <h3>Nutrition</h3>
        <Figures
          name="Nutrition"
          heads={["1 portion", portionText(wanted)].slice(wanted === 1 ? 1 : 0)}
          rows={nutrients.map((n) => [
            nutrientNames[n],
            [one, all]
              .slice(wanted === 1 ? 1 : 0)
              .map((sum) => (
                <Known sum={sum[n]} text={(v) => valueText(n, v)} />
              )),
          ])}
        />
      </section>
      {b.clip && media.some((m) => "file:" + m.id === b.clip) && (
        <div className="actions">
          <DemoIcon
            demo={b.clip}
            media={media}
            fit={preview}
            state={playing ? "playing" : "paused"}
          />
          {!still && (
            <button onClick={() => play(!playing)}>
              {playing ? "Pause clip" : "Play clip"}
            </button>
          )}
        </div>
      )}
      <Notes
        items={[
          ["Instructions", b.steps],
          ["Storage", b.storage],
        ]}
      />
      {b.link && (
        <p>
          <a href={b.link} target="_blank" rel="noreferrer">
            Open recipe link
          </a>
        </p>
      )}
      <button
        disabled={busy}
        onClick={() => save([{ ...recipe, archived: active(recipe) }])}
      >
        {active(recipe) ? "Archive" : "Restore"} recipe
      </button>
    </>
  );
}

function MealView({
  meal,
  logs,
  open,
}: {
  meal: Rec<"meal">;
  logs: Rec<"food">[];
  open: (what: Open) => void;
}) {
  const b = meal.body;
  const planned = total(b.items);
  const eaten = total(logs.flatMap((l) => l.body.items));
  return (
    <>
      <p>Planned: {portionText(b.portions)}</p>
      <div className="actions">
        {b.day <= day() && (
          <button
            className="primary"
            onClick={() => open({ name: "food", source: meal })}
          >
            {logs.length ? "Log more" : "Log as eaten"}
          </button>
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
        <Figures
          name="Planned against eaten"
          heads={["Planned", "Eaten", "Change"]}
          rows={nutrients.map((n) => {
            const by = compare(eaten[n], planned[n]);
            return [
              nutrientNames[n],
              [
                <Known sum={planned[n]} text={(v) => valueText(n, v)} />,
                <Known sum={eaten[n]} text={(v) => valueText(n, v)} />,
                by === null
                  ? "–"
                  : by === 0
                    ? "Same"
                    : (by > 0 ? "+" : "−") + valueText(n, Math.abs(by)),
              ],
            ];
          })}
        />
        <p>A change is shown only when both sides are complete.</p>
      </section>
      <Notes items={[["Instructions", b.steps]]} />
    </>
  );
}

function RecipeList({
  records,
  busy,
  save,
  open,
}: Track & { open: (what: Open) => void }) {
  const recipes = children(records, "recipe");
  return (
    <>
      <div className="actions">
        <button
          className="primary"
          onClick={() => open({ name: "recipeForm" })}
        >
          + New recipe
        </button>
      </div>
      {!recipes.some(active) && (
        <p>Save a recipe once, then plan or log it in any portion.</p>
      )}
      {recipes.filter(active).map((r) => {
        const one = total(portionsOf(r.body, 1));
        return (
          <button
            className="card"
            key={r.id}
            onClick={() => open({ name: "recipe", id: r.id })}
          >
            {r.body.title}
            <small>
              {plural(r.body.servings, "serving")} · 1 portion:{" "}
              {one.kcal.value === null
                ? "calories unknown"
                : (one.kcal.missing ? "at least " : "") +
                  valueText("kcal", one.kcal.value)}
            </small>
          </button>
        );
      })}
      <Removed
        items={recipes}
        busy={busy}
        label={(r) => (r as Rec<"recipe">).body.title}
        restore={(r) => save([r])}
      />
    </>
  );
}

type Open =
  | { name: "recipes" }
  | { name: "recipe"; id: string; portions?: number }
  | { name: "meal"; id: string }
  | { name: "recipeForm"; record?: Rec<"recipe"> }
  | {
      name: "plan";
      record?: Rec<"meal">;
      source?: Rec<"recipe">;
      portions?: number;
    }
  | {
      name: "food";
      record?: Rec<"food">;
      source?: Rec<"recipe"> | Rec<"meal">;
      portions?: number;
    }
  | { name: "drink"; record?: Rec<"drink"> }
  | { name: "supplement"; record?: Rec<"supplement"> }
  | { name: "intake" };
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

export default function Food(track: Track) {
  const { records, busy, error, save } = track;
  const [date, go] = useState(day());
  const [opened, open] = useState<Open>();
  // Forms opened from a recipe or meal go back to it.
  const [from, back] = useState<Open>();
  const close = () => {
    // Closing it itself gives the focus back to what opened it.
    document.querySelector<HTMLDialogElement>(".drawer[open]")?.close();
    open(undefined);
    back(undefined);
  };
  const food = dayFood(records, date);
  const target = food.target?.body;
  const today = date === day();
  const logged = date <= day();
  const logsOf = (meal: Rec<"meal">) =>
    children(records, "food", meal.id).filter(active);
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
  return (
    <>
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
                      onClick={() => open({ name: "meal", id: m.id })}
                    >
                      {m.body.title}
                      <small>
                        {[
                          "Planned",
                          m.body.time,
                          portionText(m.body.portions),
                          logged && !logsOf(m).length && "Not logged",
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </small>
                    </button>
                    {logged && !logsOf(m).length && (
                      <button
                        aria-label={"Log " + m.body.title}
                        aria-haspopup="dialog"
                        onClick={() => open({ name: "food", source: m })}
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
                            f.parent || f.body.items.some((i) => i.portioned)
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
      {opened && (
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
                chosen={opened.name === "recipe" ? opened.portions : undefined}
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
            <MealView meal={meal} logs={logsOf(meal)} open={into} />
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
                Targets count from their start date. Earlier days keep the ones
                they had.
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
              onClick={() => save([{ ...food.target!, archived: true }], close)}
            >
              Archive targets from {shortDate(food.target.body.from)}
            </button>
          )}
        </Drawer>
      )}
    </>
  );
}

// The day at a glance, for the Health overview.
export function FoodToday({
  records,
  open,
}: {
  records: Rec[];
  open: () => void;
}) {
  const { meals, foods, eaten, water, target } = dayFood(records, day());
  const left = meals.filter(
    (m) => !children(records, "food", m.id).some(active),
  ).length;
  return (
    <section className="career" aria-label="Food today">
      <div>
        <div className="bar sectionBar">
          <h2>Food today</h2>
          <button onClick={open}>Open food</button>
        </div>
        <p>{foods.length ? totalText(eaten) : "No food logged yet."}</p>
        <p>
          {[
            left > 0 && plural(left, "planned meal") + " not logged",
            water.value === null
              ? "No drinks logged"
              : water.value +
                (target?.body.water ? ` of ${target.body.water}` : "") +
                " ml drunk",
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </div>
    </section>
  );
}
