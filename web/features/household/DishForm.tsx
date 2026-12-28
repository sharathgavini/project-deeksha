import { useRef, useState } from "react";
import type { Home, Shared } from "../../../src/contracts/household.ts";
import { mealOf, placed } from "../../../src/contracts/meals.ts";
import type { FoodItem } from "../../../src/contracts/nutrition.ts";
import { shortDate } from "../../shared/dates.ts";
import { usePlannedDishes } from "../../shared/history.ts";
import { mealName, suggestedMeal } from "../../shared/meals.ts";
import { active, children, type Track } from "../../shared/records.ts";
import { same } from "../../shared/same.ts";
import { Field } from "../../ui/Controls.tsx";
import { MealPick } from "../../ui/MealPick.tsx";
import { Loaded } from "../../ui/Loaded.tsx";
import { Long, RecordForm, Text } from "../../ui/RecordForm.tsx";
import { Items, portionText } from "../nutrition/FoodParts.tsx";
import {
  ItemFields,
  itemFrom,
  totalText,
  typed,
} from "../nutrition/ItemFields.tsx";
import { total } from "../nutrition/intake.ts";
import { scale } from "../nutrition/portions.ts";
import { portionOf, sharedOf } from "./meals.ts";
import { whoText } from "./people.ts";
import { newId } from "../../shared/newId.ts";

type Row = { key: string; value: ReturnType<typeof typed> };
const rowOf = (item?: FoodItem): Row => ({
  key: crypto.randomUUID(),
  value: typed(item),
});

// Plans a shared meal. Swapping puts another one in its place, so what was
// logged of the first still shows what it was.
export function DishForm({
  home,
  records,
  dish: current,
  swap = false,
  date,
  busy,
  error,
  share,
  done,
  cancel,
}: Track & {
  home: Home;
  dish?: Shared<"dish">;
  swap?: boolean;
  date: string;
  done: () => void;
  cancel: () => void;
}) {
  // As it was when the form opened. The other person may change it meanwhile.
  const [dish] = useState(current);
  const opened = useRef<Shared[]>(dish ? [dish] : []);
  const changed =
    dish &&
    current &&
    !(dish.archived === current.archived && same(dish.body, current.body));
  const b = dish?.body;
  const own = children(records, "recipe")
    .filter(active)
    .map((r) => ({ id: "r" + r.id, body: r.body }));
  // What either person planned before, so both can use the other's dishes.
  const all = usePlannedDishes();
  const before = new Map(
    (all.dishes ?? sharedOf(home, "dish")).map(({ body }) => {
      const name = body.title.toLowerCase();
      return [name, { id: "d" + name, body }];
    }),
  );
  for (const r of own) before.delete(r.body.title.toLowerCase());
  const earlier = [...before.values()].sort((x, y) =>
    x.body.title.localeCompare(y.body.title),
  );
  const [suggested] = useState(() => suggestedMeal(home, records));
  const start = swap ? undefined : b;
  const [picked, pick] = useState("");
  const [title, setTitle] = useState(start?.title ?? "");
  const [link, setLink] = useState(start?.link ?? "");
  const [steps, setSteps] = useState(start?.steps ?? "");
  const [servings, setServings] = useState(String(start?.servings ?? 1));
  const [rows, set] = useState<Row[]>(() =>
    start ? start.items.map(rowOf) : [rowOf()],
  );
  const [typing, type] = useState(!start);
  const [portions, setPortions] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      home.members.map((m) => [m.id, String(b ? portionOf(b, m.id) : 1)]),
    ),
  );
  const items = rows.map((r) => itemFrom(r.value));
  const eating = home.members.reduce(
    (sum, m) => sum + (Number(portions[m.id]) || 0),
    0,
  );
  const makes = Number(servings) > 0 ? Number(servings) : 1;
  const name = dish ? (swap ? "Swap meal" : "Edit shared meal") : "Plan a meal";
  return (
    <RecordForm
      title={name}
      heading={false}
      busy={busy}
      error={error}
      cancel={cancel}
      submit={(v) => {
        if (!eating) throw Error("Give at least one person a portion.");
        const next: Shared<"dish"> = {
          kind: "dish",
          id: dish && !swap ? dish.id : newId("dish"),
          archived: false,
          body: {
            day: v("day"),
            time: v("time"),
            ...placed(v("meal")),
            title: title.trim(),
            servings: makes,
            items,
            steps: steps.trim(),
            link: link.trim(),
            note: v("note"),
            portions: {
              ...b?.portions,
              ...Object.fromEntries(
                home.members.map((m) => [m.id, Number(portions[m.id]) || 0]),
              ),
            },
          },
        };
        share(
          current && swap ? [{ ...current, archived: true }, next] : [next],
          done,
          opened,
        );
      }}
    >
      {changed && (
        <p role="status">
          Changed elsewhere since you opened this.{" "}
          {current.archived
            ? "It was removed from the plan."
            : "Now " +
              [
                current.body.title,
                mealName(home, current.body),
                shortDate(current.body.day),
                current.body.time,
                whoText(current.body, home),
              ]
                .filter(Boolean)
                .join(" · ") +
              "."}
        </p>
      )}
      {(swap || !dish) && (
        <Loaded {...all} failed="Could not load the dishes planned before." />
      )}
      {(swap || !dish) && own.length + earlier.length > 0 && (
        <Field label={swap ? "Swap for" : "Dish"}>
          <select
            value={picked}
            onChange={(e) => {
              const id = e.target.value;
              const found = [...own, ...earlier].find((x) => x.id === id);
              pick(id);
              type(!found);
              setTitle(found?.body.title ?? "");
              setLink(found?.body.link ?? "");
              setSteps(found?.body.steps ?? "");
              setServings(String(found?.body.servings ?? 1));
              set(found ? found.body.items.map(rowOf) : [rowOf()]);
            }}
          >
            <option value="">None, type the dish</option>
            {own.length > 0 && (
              <optgroup label="Your recipes">
                {own.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.body.title}
                  </option>
                ))}
              </optgroup>
            )}
            {earlier.length > 0 && (
              <optgroup label="Planned before">
                {earlier.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.body.title}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
        </Field>
      )}
      <Field label="Title">
        <input
          required
          pattern=".*\S.*"
          maxLength={200}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </Field>
      <MealPick home={home} value={b ? mealOf(b) : suggested} />
      <Text
        label="Date"
        name="day"
        type="date"
        max="9999-12-25"
        value={b?.day ?? date}
        required
      />
      <Text label="Time" name="time" type="time" value={b?.time} />
      {home.members.map((m) => (
        <Field
          key={m.id}
          label={m.id === home.me ? "Your portions" : "Portions for " + m.name}
        >
          <input
            type="number"
            inputMode="decimal"
            min="0"
            max="100"
            step="any"
            required
            value={portions[m.id]}
            onChange={(e) =>
              setPortions({ ...portions, [m.id]: e.target.value })
            }
          />
        </Field>
      ))}
      {typing ? (
        <>
          <Field label="Portions these amounts make">
            <input
              type="number"
              inputMode="decimal"
              min="0.05"
              max="100"
              step="any"
              required
              value={servings}
              onChange={(e) => setServings(e.target.value)}
            />
          </Field>
          {rows.map((r, i) => (
            <ItemFields
              key={r.key}
              title={"Ingredient " + (i + 1)}
              value={r.value}
              change={(value) =>
                set(rows.map((x) => (x.key === r.key ? { ...x, value } : x)))
              }
              remove={
                rows.length > 1
                  ? () => set(rows.filter((x) => x.key !== r.key))
                  : undefined
              }
            />
          ))}
          <div className="actions">
            <button
              type="button"
              disabled={rows.length >= 50}
              onClick={() => set([...rows, rowOf()])}
            >
              + Add ingredient
            </button>
          </div>
          <Field label="Instructions">
            <textarea
              rows={3}
              maxLength={20000}
              value={steps}
              onChange={(e) => setSteps(e.target.value)}
            />
          </Field>
        </>
      ) : (
        <div className="cook">
          <p>To cook, {portionText(eating)}</p>
          <Items items={scale(items, eating / makes)} />
          <div className="actions">
            <button type="button" onClick={() => type(true)}>
              Edit ingredients
            </button>
          </div>
        </div>
      )}
      <p role="status">
        One portion: {totalText(total(scale(items, 1 / makes)))}
      </p>
      <Long label="Note" name="note" value={swap ? "" : b?.note} />
      <p className="note">
        {home.members.length > 1
          ? "Both of you see this meal, its nutrition and both portions."
          : "Anyone who joins your household sees this meal and its nutrition."}{" "}
        Targets, logs and recipes stay private.
      </p>
    </RecordForm>
  );
}
