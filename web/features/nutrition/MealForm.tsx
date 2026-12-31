import { useState } from "react";
import { mealOf, placed } from "../../../src/contracts/meals.ts";
import type { Eaten } from "../../../src/contracts/nutrition.ts";
import type { Repeating } from "../../../src/contracts/repeats.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import { clockNow } from "../../shared/clock.ts";
import { day } from "../../shared/dates.ts";
import { mealName, suggestedMeal } from "../../shared/meals.ts";
import { fallsOn, partsOf } from "../../shared/repeats.ts";
import { active, children } from "../../shared/records.ts";
import { Field } from "../../ui/Controls.tsx";
import { RepeatFields, repeatingOf, ruleOf } from "../../ui/RepeatFields.tsx";
import { VegPick, vegPart, vegText, type Veg } from "../../ui/VegPick.tsx";
import { MealPick } from "../../ui/MealPick.tsx";
import { Long, RecordForm, Text } from "../../ui/RecordForm.tsx";
import { LogDate, make, type FormProps } from "../../ui/recordForms.tsx";
import {
  ItemFields,
  itemFrom,
  totalText,
  typed,
  type Typed,
} from "./ItemFields.tsx";
import { PhotoField } from "./PhotoField.tsx";
import { logsOf, total } from "./intake.ts";
import { amountText, followsPortions, originOf, scale } from "./portions.ts";
import type { Photo } from "./shrinkPhoto.ts";

type Row = { key: string; focus?: boolean } & (
  { base: Eaten; typed?: undefined } | { typed: Typed; base?: undefined }
);
const typedRow = (item?: Eaten): Row => ({
  key: crypto.randomUUID(),
  typed: typed(item),
});
const baseRow = (item: Eaten): Row => ({
  key: crypto.randomUUID(),
  base: item,
});

// Plans a meal or logs what was eaten. What comes from a recipe or a plan is
// copied, so a substitute or another portion only changes this record.
export function MealForm({
  kind,
  record,
  source,
  chosen,
  dish,
  date,
  records,
  home,
  sendPhoto,
  busy,
  error,
  save,
  done,
  cancel,
}: Omit<FormProps<"meal" | "food">, "record"> & {
  kind: "meal" | "food";
  record?: Rec<"meal"> | Rec<"food">;
  source?: Rec<"meal"> | Rec<"recipe">;
  // Portions already picked on the recipe.
  chosen?: number;
  // The shared meal being logged, when the source is one.
  dish?: string;
  date: string;
}) {
  const [picked, pick] = useState(source);
  const [suggested] = useState(() => suggestedMeal(home, records));
  // Rows from a recipe or plan follow the portions. Typed ones do not.
  const rowsOf = (from?: Rec): Row[] => {
    if (from?.kind === "recipe") return from.body.items.map(baseRow);
    if (from?.kind !== "meal" && from?.kind !== "food") return [typedRow()];
    const { items } = from.body;
    // A plan typed by hand is itself what a log of it follows.
    if (from.kind === "meal" && !record && !from.parent)
      return items.map(baseRow);
    const parent = records.find(
      (r) =>
        r.id === from.parent &&
        r.kind === (from.kind === "meal" ? "recipe" : "meal"),
    ) as Rec<"recipe"> | Rec<"meal"> | undefined;
    const follows = followsPortions(from, parent);
    return items.map((i, n) => (follows[n] ? baseRow(i) : typedRow(i)));
  };
  const [rows, set] = useState<Row[]>(() => rowsOf(record ?? source));
  const origin = record
    ? originOf(record)
    : !picked
      ? "typed"
      : picked.kind === "recipe"
        ? "recipe"
        : "plan";
  const linked = origin !== "typed";
  const shared = record ? record.kind === "food" && record.body.dish : dish;
  const per = record
    ? record.body.portions
    : picked?.kind === "recipe"
      ? picked.body.servings
      : (picked?.body.portions ?? 1);
  const first =
    record?.body.portions ?? chosen ?? (picked?.kind === "meal" ? per : 1);
  const [portions, setPortions] = useState(String(first));
  const by = Number(portions) > 0 ? Number(portions) / per : 1;
  const items = rows.map((r) =>
    r.base
      ? { ...scale([r.base], by)[0], portioned: true as const }
      : itemFrom(r.typed),
  );
  const update = (key: string, next: Partial<Row>) =>
    set(rows.map((r) => (r.key === key ? ({ key, ...next } as Row) : r)));
  const recipes = children(records, "recipe").filter(active);
  const b = record?.body ?? picked?.body;
  const dated = record?.body ?? (picked?.kind === "meal" && picked.body);
  const planning = kind === "meal";
  const [saved, keep] = useState(
    record?.kind === "food" ? record.body.photo : undefined,
  );
  const [veg, setVeg] = useState(
    vegText(planning && b && "veg" in b ? b.veg : undefined),
  );
  const [rule, setRule] = useState(() => ruleOf());
  // One day of a repeat, which is changed as a whole somewhere else.
  const partOf = record && !!partsOf(record.id);
  const [photo, choose] = useState<Photo>();
  const [sending, send] = useState(false);
  const [problem, setProblem] = useState("");
  const photoOf = photo?.id ?? saved;
  // The meal, the repeat that takes its place, or both.
  const planned = (
    body: Omit<Rec<"food">["body"], "photo" | "dish">,
    again: Repeating | false | undefined,
    apart: boolean,
    left: boolean,
  ): Rec[] => {
    const { day, ...rest } = body;
    const meal = {
      ...rest,
      ...vegPart(veg),
      // A plan is never made from another plan.
      origin: origin === "recipe" ? ("recipe" as const) : ("typed" as const),
      steps:
        record?.kind === "meal"
          ? record.body.steps
          : (picked?.body.steps ?? ""),
    };
    const old = left ? undefined : (record as Rec<"meal"> | undefined);
    const one = make(
      "meal",
      { ...meal, day },
      old,
      picked?.kind === "recipe" ? picked.id : null,
    );
    if (!again) return [one];
    return [
      ...(apart ? [one] : old ? [{ ...old, archived: true }] : []),
      make("mealRepeat", {
        ...meal,
        ...again,
        ...(apart && fallsOn(again, day) && { skip: [day] }),
      }),
    ];
  };
  return (
    <RecordForm
      title={
        planning
          ? record
            ? "Edit planned meal"
            : "Plan meal"
          : record
            ? "Edit food"
            : "Log food"
      }
      busy={busy || sending}
      error={problem || error}
      cancel={cancel}
      submit={(v) => {
        if (!v("title") && !items.length && !photoOf)
          throw Error("Give it a title or a food.");
        const body = {
          day: v("day"),
          time: v("time"),
          ...placed(v("meal")),
          title:
            v("title") ||
            items
              .map((i) => i.name)
              .join(", ")
              .slice(0, 200) ||
            mealName(home, placed(v("meal"))),
          portions: Number(portions),
          items,
          note: v("note"),
          origin,
        };
        // A day of a repeat that moves leaves its own day empty.
        const left =
          planning && record && partsOf(record.id)?.[1] === record.body.day
            ? record.body.day !== body.day
            : false;
        const again = planning && repeatingOf(rule, body.day, []);
        // Starting to repeat puts the first day of the repeat in its place,
        // unless it was logged already or no day of it is that one.
        const apart =
          !!again &&
          !!record &&
          (!fallsOn(again, body.day) ||
            logsOf(records, record.id, record.body.day).length > 0);
        const changes = [
          ...(left ? [{ ...record!, archived: true }] : []),
          ...(planning
            ? planned(body, again, apart, left)
            : [
                make(
                  "food",
                  {
                    ...body,
                    ...(shared && { dish: shared }),
                    ...(photoOf && { photo: photoOf }),
                  },
                  record as Rec<"food"> | undefined,
                  picked?.kind === "meal" && !shared ? picked.id : null,
                ),
              ]),
        ];
        if (!photo) {
          void save(changes, done);
          return;
        }
        setProblem("");
        send(true);
        sendPhoto(photo)
          .then(
            () => save(changes, done),
            (reason) => setProblem(reason.message),
          )
          .finally(() => send(false));
      }}
    >
      {!record && !source && recipes.length > 0 && (
        <Field label="Recipe">
          <select
            value={picked?.id ?? ""}
            onChange={(e) => {
              const next = recipes.find((r) => r.id === e.target.value);
              pick(next);
              set(rowsOf(next));
              setPortions("1");
            }}
          >
            <option value="">None, type the food</option>
            {recipes.map((r) => (
              <option key={r.id} value={r.id}>
                {r.body.title}
              </option>
            ))}
          </select>
        </Field>
      )}
      {!planning && (
        <PhotoField
          saved={saved}
          title={b?.title ?? "food"}
          chosen={photo}
          choose={(next) => {
            choose(next);
            // A photo is enough, without the name of a food.
            set(rows.filter((r) => !r.typed || r.typed.name.trim()));
          }}
          remove={() => {
            choose(undefined);
            keep(undefined);
          }}
        />
      )}
      <MealPick home={home} value={dated ? mealOf(dated) : suggested} />
      {planning ? (
        <Text
          label="Date"
          name="day"
          type="date"
          max="9999-12-25"
          value={dated ? dated.day : date}
          required
        />
      ) : (
        <LogDate value={dated && dated.day < day() ? dated.day : date} />
      )}
      <Text
        label="Time"
        name="time"
        type="time"
        value={
          dated && (record || planning)
            ? dated.time
            : planning || date !== day()
              ? ""
              : clockNow()
        }
      />
      <Text
        key={picked?.id}
        label={linked ? "Title" : "Title (optional)"}
        name="title"
        value={b?.title}
      />
      {linked && (
        <Field label={planning ? "Portions" : "Portions eaten"}>
          <input
            type="number"
            inputMode="decimal"
            min="0.05"
            max="100"
            step="any"
            required
            value={portions}
            onChange={(e) => setPortions(e.target.value)}
          />
        </Field>
      )}
      {rows.map((r, i) =>
        r.base ? (
          <div className="foodRow" key={r.key}>
            <span>
              {r.base.name}
              <small>{amountText(items[i]) || "No quantity"}</small>
            </span>
            <span className="actions">
              <button
                type="button"
                aria-label={"Substitute " + r.base.name}
                onClick={() =>
                  update(r.key, {
                    focus: true,
                    typed: {
                      ...typed(),
                      unit: r.base.unit,
                      instead: r.base.name,
                    },
                  })
                }
              >
                Substitute
              </button>
              <button
                type="button"
                aria-label={"Leave out " + r.base.name}
                onClick={() => set(rows.filter((x) => x.key !== r.key))}
              >
                Leave out
              </button>
            </span>
          </div>
        ) : (
          <ItemFields
            key={r.key}
            title={
              r.typed.instead
                ? "Instead of " + r.typed.instead
                : "Food " + (i + 1)
            }
            focus={r.focus}
            value={r.typed}
            change={(next) => update(r.key, { typed: next })}
            remove={() => set(rows.filter((x) => x.key !== r.key))}
          />
        ),
      )}
      <div className="actions">
        <button
          type="button"
          disabled={rows.length >= 50}
          onClick={() => set([...rows, { ...typedRow(), focus: true }])}
        >
          + Add food
        </button>
      </div>
      {linked && rows.some((r) => r.typed) && (
        <p className="note">
          Portions change only the food from the recipe or plan. Enter an added
          food or a substitute as the whole amount{" "}
          {planning ? "planned" : "eaten"}.
        </p>
      )}
      <p role="status">{totalText(total(items))}</p>
      {planning && (
        <VegPick value={veg} onChange={(e) => setVeg(e.target.value as Veg)} />
      )}
      {planning &&
        (partOf ? (
          <p>
            This changes one day of a repeat. To change the others, go back and
            choose “Change from this day on”.
          </p>
        ) : (
          <RepeatFields rule={rule} change={setRule} />
        ))}
      <Long label="Note" name="note" value={record?.body.note} />
    </RecordForm>
  );
}
