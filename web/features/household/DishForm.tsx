import { useRef, useState } from "react";
import type {
  Dish,
  PlannedKind,
  Shared,
} from "../../../src/contracts/household.ts";
import { mealOf, placed } from "../../../src/contracts/meals.ts";
import type { FoodItem } from "../../../src/contracts/nutrition.ts";
import type { Bodies, Rec } from "../../../src/contracts/records.ts";
import { day, shortDate } from "../../shared/dates.ts";
import { usePlannedDishes } from "../../shared/history.ts";
import { mealName, suggestedMeal } from "../../shared/meals.ts";
import { newId } from "../../shared/newId.ts";
import { partsOf } from "../../shared/repeats.ts";
import { active, children, type Track } from "../../shared/records.ts";
import { same } from "../../shared/same.ts";
import { vegFor } from "../../shared/vegDays.ts";
import { Field } from "../../ui/Controls.tsx";
import { Loaded } from "../../ui/Loaded.tsx";
import { MealPick } from "../../ui/MealPick.tsx";
import { Long, RecordForm, Text } from "../../ui/RecordForm.tsx";
import { make } from "../../ui/recordForms.tsx";
import { VegPick, vegPart, vegText, type Veg } from "../../ui/VegPick.tsx";
import { Items, portionText } from "../nutrition/FoodParts.tsx";
import {
  ItemFields,
  itemFrom,
  totalText,
  typed,
} from "../nutrition/ItemFields.tsx";
import { total } from "../nutrition/intake.ts";
import { scale } from "../nutrition/portions.ts";
import {
  RepeatFields,
  endedBefore,
  repeatingOf,
  ruleOf,
} from "./RepeatFields.tsx";
import { portionOf, repeatOf, sharedOf } from "./meals.ts";
import { nameOf, whoText } from "./people.ts";
import { savedOf } from "./shared.ts";
import "./household.css";

type Row = { key: string; value: ReturnType<typeof typed> };
const rowOf = (item?: FoodItem): Row => ({
  key: crypto.randomUUID(),
  value: typed(item),
});
// What a dish that was planned before brings along.
type Before = Pick<Dish, "title" | "servings" | "items" | "steps" | "link"> & {
  portions?: Dish["portions"];
  veg?: boolean;
};
// How many stand on top, the latest first.
const mostRecent = 8;

// The one form that plans a meal, for both or only for this person. A dish and
// Save are enough. Swapping puts another one in its place, so what was logged
// of the first still shows what it was.
export function DishForm({
  home,
  records,
  dish: current,
  swap = false,
  repeat,
  source,
  chosen,
  date,
  busy,
  error,
  share,
  save,
  done,
  cancel,
}: Track & {
  dish?: Shared<"dish">;
  swap?: boolean;
  // Changes this repeat from `date` on. What came before stays.
  repeat?: Shared<"repeat"> | Rec<"mealRepeat">;
  // Starts with this recipe, and with the portions picked there.
  source?: Rec<"recipe">;
  chosen?: number;
  date: string;
  done: () => void;
  cancel: () => void;
}) {
  // As it was when the form opened. The other person may change it meanwhile.
  const [dish] = useState(current);
  // A day of a repeat is not saved by itself yet.
  const opened = useRef<Shared[]>(
    dish && savedOf(home, dish)
      ? [dish]
      : repeat?.kind === "repeat"
        ? [repeat]
        : [],
  );
  const changed =
    dish &&
    current &&
    !(dish.archived === current.archived && same(dish.body, current.body));
  const me = home?.me ?? 0;
  // The amounts of a private one are for this person's portions.
  const forMe = <P extends { portions: number }>(m: P) => {
    const portions: Record<string, number> = { [me]: m.portions };
    return {
      ...(m as Omit<P, "portions">),
      ...{ servings: m.portions, link: "", portions },
    };
  };
  const b: (Omit<Dish, "day"> & { day?: string }) | undefined =
    dish?.body ??
    (repeat?.kind === "mealRepeat" ? forMe(repeat.body) : repeat?.body);
  const members = home?.members ?? [{ id: me, name: "" }];

  const all = usePlannedDishes();
  const [suggested] = useState(() => suggestedMeal(home, records));
  // What was planned before, the latest last, so that both can use the dishes of
  // the other. A meal of only this person is offered to nobody else.
  const before = new Map<string, Before>();
  for (const body of [
    ...children(records, "meal")
      .filter(active)
      .map((m) => forMe(m.body)),
    ...children(records, "mealRepeat").map((m) => forMe(m.body)),
    ...(home ? sharedOf(home, "repeat") : []).map((r) => r.body),
    ...(all.dishes ?? (home ? sharedOf(home, "dish") : [])).map((d) => d.body),
  ]) {
    const name = body.title.toLowerCase();
    before.delete(name);
    before.set(name, body);
  }
  const own = children(records, "recipe")
    .filter(active)
    .map((r) => ({ id: "r" + r.id, body: r.body as Before }));
  const recipes = new Set(own.map((r) => r.body.title.toLowerCase()));
  const earlier = [...before]
    .filter(([name]) => !recipes.has(name))
    .map(([name, body]) => ({ id: "d" + name, body }))
    .reverse();
  const groups = [
    ["Recent", earlier.slice(0, mostRecent)],
    ["Your recipes", own],
    [
      "Planned before",
      earlier
        .slice(mostRecent)
        .sort((x, y) => x.body.title.localeCompare(y.body.title)),
    ],
  ] as const;

  const start: Before | undefined = swap ? undefined : (b ?? source?.body);
  const [picked, pick] = useState(source ? "r" + source.id : "");
  const [title, setTitle] = useState(start?.title ?? "");
  const [link, setLink] = useState(start?.link ?? "");
  const [steps, setSteps] = useState(start?.steps ?? "");
  const [servings, setServings] = useState(String(start?.servings ?? 1));
  const [veg, setVeg] = useState(vegText(start?.veg));
  const [when, setWhen] = useState(b?.day ?? date);
  const [rows, set] = useState<Row[]>(() => start?.items.map(rowOf) ?? []);
  const [typing, type] = useState(!start?.items.length);
  const [alone, justMe] = useState(!home || repeat?.kind === "mealRepeat");
  const [rule, setRule] = useState(() => ruleOf(repeat?.body));
  // Each amount as last time, until someone types another one.
  const amounts = (from?: Before) => {
    const last =
      from && (from.portions ?? before.get(from.title.toLowerCase())?.portions);
    return Object.fromEntries(
      members.map((m) => [m.id, String(last?.[m.id] ?? 1)]),
    );
  };
  const [portions, setPortions] = useState<Record<string, string>>(() =>
    b
      ? Object.fromEntries(
          members.map((m) => [m.id, String(portionOf(b, m.id))]),
        )
      : { ...amounts(start), ...(chosen && { [me]: String(chosen) }) },
  );
  const [touched, touch] = useState(!!b || !!chosen);

  const items = rows.map((r) => itemFrom(r.value));
  const eaters = alone ? members.filter((m) => m.id === me) : members;
  const eating = eaters.reduce(
    (sum, m) => sum + (Number(portions[m.id]) || 0),
    0,
  );
  // The people for whom the chosen day is vegetarian.
  const strict = when ? vegFor(home, when, alone ? me : undefined) : [];
  const makes = Number(servings) > 0 ? Number(servings) : 1;
  const name = repeat
    ? "Change repeat"
    : dish
      ? swap
        ? "Swap meal"
        : "Edit shared meal"
      : "Plan a meal";
  // The days from here on that already have a dish of their own.
  const singles = (from: string) =>
    repeat
      ? [
          ...repeat.body.skip,
          ...[...(home?.shared ?? []), ...records]
            .filter((r) => r.kind === "dish" || r.kind === "meal")
            .map((r) => partsOf(r.id))
            .flatMap((p) => (p?.[0] === repeat.id ? p[1] : [])),
        ].filter((d) => d >= from)
      : [];
  return (
    <RecordForm
      title={name}
      heading={false}
      busy={busy}
      error={error}
      cancel={cancel}
      submit={(v) => {
        if (!eating) throw Error("Give at least one person a portion.");
        const day = v("day");
        const again = repeatingOf(rule, day, singles(day));
        // Without earlier days the repeat itself changes.
        const kept = repeat && date <= repeat.body.from ? repeat.id : undefined;
        const body = {
          time: v("time"),
          ...placed(v("meal")),
          ...vegPart(veg),
          title: title.trim(),
          steps: steps.trim(),
          note: v("note"),
        };
        if (alone) {
          const meal: Omit<Bodies["meal"], "day"> = {
            ...body,
            portions: eating,
            items: scale(items, eating / makes).map((i) => ({
              ...i,
              portioned: true as const,
            })),
            origin: "recipe",
          };
          const row = again
            ? make("mealRepeat", { ...meal, ...again })
            : make(
                "meal",
                { ...meal, day },
                undefined,
                picked.startsWith("r") ? picked.slice(1) : null,
              );
          const old =
            repeat?.kind === "mealRepeat" && !(kept && again)
              ? [endedBefore(repeat, date)]
              : [];
          void save(
            [...old, kept && again ? ({ ...row, id: kept } as Rec) : row],
            done,
          );
          return;
        }
        const shared = {
          ...body,
          servings: makes,
          items,
          link: link.trim(),
          portions: {
            ...b?.portions,
            ...Object.fromEntries(
              members.map((m) => [m.id, Number(portions[m.id]) || 0]),
            ),
          },
        };
        // A day of a repeat that moves leaves its own day empty.
        const moved =
          dish && day !== dish.body.day && !!repeatOf(home!, dish.id);
        const next: Shared<PlannedKind> = again
          ? {
              ...{ kind: "repeat", id: kept ?? newId("repeat") },
              ...{ archived: false, body: { ...shared, ...again } },
            }
          : {
              ...{ kind: "dish", archived: false },
              id: dish && !swap && !moved ? dish.id : newId("dish"),
              body: { ...shared, day },
            };
        const old: Shared<PlannedKind>[] =
          current && (swap || moved)
            ? [{ ...current, archived: true }]
            : repeat?.kind === "repeat" && !(kept && again)
              ? [endedBefore(repeat, date)]
              : [];
        share([...old, next], done, opened);
      }}
    >
      {changed && home && (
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
      {(swap || !dish) && !repeat && (
        <Loaded {...all} failed="Could not load the dishes planned before." />
      )}
      {(swap || !dish) && !repeat && own.length + earlier.length > 0 && (
        <Field label={swap ? "Swap for" : "Dish"}>
          <select
            value={picked}
            onChange={(e) => {
              const id = e.target.value;
              const found = [...own, ...earlier].find((x) => x.id === id)?.body;
              pick(id);
              type(!found?.items.length);
              setTitle(found?.title ?? "");
              setLink(found?.link ?? "");
              setSteps(found?.steps ?? "");
              setVeg(vegText(found?.veg));
              setServings(String(found?.servings ?? 1));
              set(found?.items.map(rowOf) ?? []);
              if (!touched) setPortions(amounts(found));
            }}
          >
            <option value="">New dish</option>
            {groups
              .map(
                ([label, list]) =>
                  [
                    label,
                    strict.length
                      ? list.filter((r) => r.body.veg || r.id === picked)
                      : list,
                  ] as const,
              )
              .map(
                ([label, list]) =>
                  list.length > 0 && (
                    <optgroup key={label} label={label}>
                      {list.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.body.title}
                        </option>
                      ))}
                    </optgroup>
                  ),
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
          onChange={(e) => {
            setTitle(e.target.value);
            const known = before.get(e.target.value.trim().toLowerCase());
            if (!touched && !picked) setPortions(amounts(known));
            if (!veg && known) setVeg(vegText(known.veg));
          }}
        />
      </Field>
      <MealPick home={home} value={b ? mealOf(b) : suggested} />
      <Text
        label={rule.often ? "Starts" : "Date"}
        name="day"
        type="date"
        min={alone ? undefined : day()}
        max="9999-12-25"
        value={b?.day ?? date}
        onChange={(e) => setWhen(e.target.value)}
        required
      />
      {strict.length > 0 && (
        <p role="status">
          Vegetarian day for{" "}
          {strict.map((m) => (m.id === me ? "you" : m.name)).join(" and ")}.{" "}
          {(swap || !dish) &&
            !repeat &&
            "Only dishes marked vegetarian are offered. "}
          {veg === "yes"
            ? ""
            : rule.often
              ? "A repeat that is not marked vegetarian skips such days."
              : "This meal is not marked vegetarian. You can still save it."}
        </p>
      )}
      <details
        className="moreOptions"
        open={!!dish || !!repeat}
        // A field that keeps the form from saving has to be seen.
        onInvalidCapture={(e) => {
          e.currentTarget.open = true;
        }}
      >
        <summary>
          More options
          <small>
            {home && !alone
              ? members
                  .map((m) => nameOf(home, m.id) + " " + (portions[m.id] || 0))
                  .join(" · ")
              : portionText(eating)}
          </small>
        </summary>
        <div className="fields">
          {home && !dish && !repeat && (
            <label className="check">
              <input
                type="checkbox"
                checked={alone}
                onChange={(e) => justMe(e.target.checked)}
              />
              Just me
            </label>
          )}
          <VegPick
            value={veg}
            onChange={(e) => setVeg(e.target.value as Veg)}
          />
          {!dish && <RepeatFields rule={rule} change={setRule} />}
          <Text label="Time" name="time" type="time" value={b?.time} />
          {eaters.map((m) => (
            <Field
              key={m.id}
              label={
                alone
                  ? "Portions"
                  : m.id === me
                    ? "Your portions"
                    : "Portions for " + m.name
              }
            >
              <input
                type="number"
                inputMode="decimal"
                min="0"
                max="100"
                step="any"
                required
                value={portions[m.id]}
                onChange={(e) => {
                  touch(true);
                  setPortions({ ...portions, [m.id]: e.target.value });
                }}
              />
            </Field>
          ))}
          {typing ? (
            <>
              {rows.length > 0 && (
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
              )}
              {rows.map((r, i) => (
                <ItemFields
                  key={r.key}
                  title={"Ingredient " + (i + 1)}
                  value={r.value}
                  change={(value) =>
                    set(
                      rows.map((x) => (x.key === r.key ? { ...x, value } : x)),
                    )
                  }
                  remove={() => set(rows.filter((x) => x.key !== r.key))}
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
          <Long label="Note" name="note" value={swap ? "" : b?.note} />
        </div>
      </details>
      {items.length > 0 && (
        <p role="status">
          {alone
            ? totalText(total(scale(items, eating / makes)))
            : "One portion: " + totalText(total(scale(items, 1 / makes)))}
        </p>
      )}
      <p className="note">
        {alone
          ? home
            ? "Only you see this meal. It stays off the shared groceries."
            : "Only you see this meal."
          : (members.length > 1
              ? "Both of you see this meal, its nutrition and both portions."
              : "Anyone who joins your household sees this meal and its nutrition.") +
            " Targets, logs and recipes stay private."}
      </p>
    </RecordForm>
  );
}
