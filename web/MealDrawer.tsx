import { useRef, useState } from "react";
import { day } from "./plan";
import { Drawer } from "./ui/Drawer";
import { Field } from "./ui/Controls";
import { Long, Notes, Pick, RecordForm, Text, shortDate } from "./ui/Records";
import {
  active,
  children,
  slots,
  type FoodItem,
  type Rec,
  type Track,
} from "./track";
import { ItemFields, MealForm, itemFrom, typed, totalText } from "./FoodForms";
import { Compared, Items, plural, portionText } from "./FoodParts";
import { logsOf, scale, total } from "./nutrition";
import {
  cooked,
  mealsFor,
  portionOf,
  portionsFor,
  sharedOf,
  type Dish,
  type Home,
  type Shared,
} from "./household";
import { same } from "./week";
import "./career.css";
import "./household.css";

export const nameOf = (home: Home, id: number) =>
  id === home.me ? "You" : (home.members.find((m) => m.id === id)?.name ?? "");
export const whoText = (dish: Dish, home: Home) =>
  home.members
    .map((m) => {
      const n = portionOf(dish, m.id);
      return `${nameOf(home, m.id)} ${n || "not eating"}`;
    })
    .join(" · ");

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
  slot,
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
  slot?: Dish["slot"];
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
  const before = new Map(
    sharedOf(home, "dish").map((d) => [
      d.body.title.toLowerCase(),
      { id: "d" + d.id, body: d.body },
    ]),
  );
  for (const r of own) before.delete(r.body.title.toLowerCase());
  const earlier = [...before.values()].sort((x, y) =>
    x.body.title.localeCompare(y.body.title),
  );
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
          id: dish && !swap ? dish.id : crypto.randomUUID(),
          archived: false,
          body: {
            day: v("day"),
            time: v("time"),
            slot: v("slot") as Dish["slot"],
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
                current.body.slot,
                shortDate(current.body.day),
                current.body.time,
                whoText(current.body, home),
              ]
                .filter(Boolean)
                .join(" · ") +
              "."}
        </p>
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
      <Pick
        label="Meal"
        name="slot"
        value={b?.slot ?? slot ?? "Dinner"}
        options={slots}
      />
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

// One planned meal, private or shared, from any screen.
export function MealDrawer({
  id,
  close,
  ...track
}: Track & { id: string; close: () => void }) {
  const { home, records, busy, error, share } = track;
  const [mode, go] = useState<"view" | "edit" | "swap" | "log">("view");
  const dish = home && sharedOf(home, "dish").find((d) => d.id === id);
  const meal =
    mealsFor(home).find((m) => m.id === id) ??
    children(records, "meal").find((m) => m.id === id);
  // Archived here or on the other phone while this was open.
  const b = dish ? dish.body : meal?.body;
  if (!b) return null;
  const logs = logsOf(records, id, b.day);
  const eaten = total(logs.flatMap((l) => l.body.items));
  const back = () => go("view");
  const form = { ...track, done: close, cancel: back };
  const cooking = home && dish ? portionsFor(dish.body, home) : 0;
  return (
    <Drawer
      title={b.title}
      subtitle={[b.slot, shortDate(b.day), b.time].filter(Boolean).join(" · ")}
      onClose={close}
    >
      {mode === "log" && meal ? (
        <MealForm
          {...form}
          kind="food"
          source={meal}
          dish={dish ? id : undefined}
          date={b.day}
        />
      ) : mode !== "view" && home && dish ? (
        <DishForm
          key={mode}
          {...form}
          home={home}
          dish={dish}
          swap={mode === "swap"}
          date={b.day}
        />
      ) : (
        <>
          {error && <p role="alert">{error}</p>}
          <p>
            {dish && home
              ? whoText(dish.body, home)
              : meal && portionText(meal.body.portions)}
          </p>
          {dish?.archived ? (
            <p>This meal was removed from the plan.</p>
          ) : (
            <div className="actions">
              {meal && b.day <= day() && (
                <button className="primary" onClick={() => go("log")}>
                  {logs.length ? "Log more" : "Log as eaten"}
                </button>
              )}
              {dish && (
                <>
                  <button onClick={() => go("swap")}>Swap</button>
                  <button onClick={() => go("edit")}>Edit</button>
                </>
              )}
            </div>
          )}
          {b.note && <p className="note">{b.note}</p>}
          <section aria-label="Ingredients">
            <h3>{dish ? "To cook, " + portionText(cooking) : "Ingredients"}</h3>
            <Items
              items={
                dish && home
                  ? cooked(dish.body, home)
                  : (meal?.body.items ?? [])
              }
            />
          </section>
          <Notes items={[["Instructions", b.steps]]} />
          {dish?.body.link && (
            <p>
              <a href={dish.body.link} target="_blank" rel="noreferrer">
                Open recipe link
              </a>
            </p>
          )}
          {meal && (
            <section aria-label="Your nutrition">
              <h3>Your {portionText(meal.body.portions)}</h3>
              <Compared planned={total(meal.body.items)} eaten={eaten} />
              {logs.length > 0 && (
                <p>
                  Logged {plural(logs.length, "time")}. Change a log under
                  Health, Food.
                </p>
              )}
            </section>
          )}
          {dish && !dish.archived && (
            <button
              disabled={busy}
              onClick={() => share([{ ...dish, archived: true }], close)}
            >
              Remove from plan
            </button>
          )}
        </>
      )}
    </Drawer>
  );
}
