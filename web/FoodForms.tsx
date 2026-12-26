import { useState } from "react";
import { day } from "./plan";
import { Field } from "./ui/Controls";
import {
  Long,
  Pick,
  RecordForm,
  Text,
  numberOrNull,
  shortDate,
  type Values,
} from "./ui/Records";
import {
  active,
  children,
  doseUnits,
  foodUnits,
  nutrients,
  slots,
  type Bodies,
  type Eaten,
  type FoodItem,
  type Nutrient,
  type Rec,
} from "./track";
import { LogDate, make, type FormProps } from "./TrainingForms";
import {
  amountText,
  followsPortions,
  nutrientNames,
  originOf,
  scale,
  total,
  valueText,
  type Total,
} from "./nutrition";
import "./nutrition.css";

export const clockNow = () =>
  new Date().toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });
const slotNow = () => {
  const hour = Number(clockNow().slice(0, 2));
  return hour < 11
    ? "Breakfast"
    : hour < 16
      ? "Lunch"
      : hour < 19
        ? "Snack"
        : "Dinner";
};

const Num = ({
  label,
  name,
  value,
  min = "0",
  max,
}: {
  label: string;
  name: string;
  value?: number | null;
  min?: string;
  max: string;
}) => (
  <Text
    label={label}
    name={name}
    type="number"
    inputMode="decimal"
    min={min}
    max={max}
    step="any"
    value={value}
  />
);

// A row being typed. Blank figures stay blank until they are saved as unknown.
export type Typed = Record<"name" | "quantity" | Nutrient, string> & {
  unit: FoodItem["unit"];
  instead?: string;
};
export const typed = (item?: Eaten): Typed => ({
  name: item?.name ?? "",
  quantity: String(item?.quantity ?? ""),
  unit: item?.unit ?? "g",
  instead: item?.instead,
  ...(Object.fromEntries(
    nutrients.map((n) => [n, String(item?.[n] ?? "")]),
  ) as Record<Nutrient, string>),
});
export const itemFrom = ({ instead, ...t }: Typed): Eaten => ({
  name: t.name.trim(),
  quantity: numberOrNull(t.quantity),
  unit: t.unit,
  ...(Object.fromEntries(
    nutrients.map((n) => [n, numberOrNull(t[n])]),
  ) as Record<Nutrient, number | null>),
  ...(instead && { instead }),
});

export function ItemFields({
  title,
  value,
  change,
  remove,
  focus,
}: {
  title: string;
  // Added by a tap, so typing starts here.
  focus?: boolean;
  value: Typed;
  change: (value: Typed) => void;
  remove?: () => void;
}) {
  const known = nutrients.filter((n) => value[n] !== "").length;
  return (
    <fieldset>
      <legend>{title}</legend>
      <Field label="Name">
        <input
          autoFocus={focus}
          required
          pattern=".*\S.*"
          maxLength={200}
          value={value.name}
          onChange={(e) => change({ ...value, name: e.target.value })}
        />
      </Field>
      <Field label="Quantity">
        <input
          type="number"
          inputMode="decimal"
          min="0.001"
          max="100000"
          step="any"
          value={value.quantity}
          onChange={(e) => change({ ...value, quantity: e.target.value })}
        />
      </Field>
      <Field label="Unit">
        <select
          value={value.unit}
          onChange={(e) =>
            change({ ...value, unit: foodUnits[e.target.selectedIndex] })
          }
        >
          {foodUnits.map((u) => (
            <option key={u}>{u}</option>
          ))}
        </select>
      </Field>
      <details>
        <summary>
          Nutrition for this quantity ({known} of {nutrients.length} known)
        </summary>
        <div className="fields">
          {nutrients.map((n) => (
            <Field
              key={n}
              label={`${nutrientNames[n]} (${n === "kcal" ? "kcal" : "g"})`}
            >
              <input
                type="number"
                inputMode="decimal"
                min="0"
                max="100000"
                step="any"
                value={value[n]}
                onChange={(e) => change({ ...value, [n]: e.target.value })}
              />
            </Field>
          ))}
        </div>
      </details>
      {remove && (
        <div className="actions">
          <button
            type="button"
            aria-label={"Remove " + title.toLowerCase()}
            onClick={remove}
          >
            Remove
          </button>
        </div>
      )}
    </fieldset>
  );
}

export const totalText = (sum: Total) => {
  const known = nutrients.filter((n) => sum[n].value !== null);
  const gaps = nutrients.some((n) => sum[n].missing);
  return known.length
    ? known
        .map(
          (n) =>
            valueText(n, sum[n].value) +
            (n === "kcal" ? "" : " " + nutrientNames[n].toLowerCase()),
        )
        .join(" · ") + (gaps ? ". Some values are missing." : "")
    : "Nutrition unknown";
};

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
  const shared = record ? record.body.dish : dish;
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
      busy={busy}
      error={error}
      cancel={cancel}
      submit={(v) => {
        const body = {
          day: v("day"),
          time: v("time"),
          slot: v("slot") as Bodies["food"]["slot"],
          title:
            v("title") ||
            items
              .map((i) => i.name)
              .join(", ")
              .slice(0, 200),
          portions: Number(portions),
          items,
          note: v("note"),
          origin,
        };
        save(
          [
            planning
              ? make(
                  "meal",
                  {
                    ...body,
                    steps:
                      record?.kind === "meal"
                        ? record.body.steps
                        : (picked?.body.steps ?? ""),
                  },
                  record as Rec<"meal"> | undefined,
                  picked?.kind === "recipe" ? picked.id : null,
                )
              : make(
                  "food",
                  { ...body, ...(shared && { dish: shared }) },
                  record as Rec<"food"> | undefined,
                  picked?.kind === "meal" && !shared ? picked.id : null,
                ),
          ],
          done,
        );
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
      <Pick
        label="Meal"
        name="slot"
        value={dated ? dated.slot : slotNow()}
        options={slots}
      />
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
                disabled={rows.length === 1}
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
            remove={
              rows.length > 1
                ? () => set(rows.filter((x) => x.key !== r.key))
                : undefined
            }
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
      <Long label="Note" name="note" value={record?.body.note} />
    </RecordForm>
  );
}

export function RecipeForm({
  record,
  media,
  upload,
  busy,
  error,
  save,
  done,
  cancel,
}: FormProps<"recipe">) {
  const b = record?.body;
  const [rows, set] = useState(() =>
    (b?.items ?? [undefined]).map((i) => ({
      key: crypto.randomUUID(),
      value: typed(i),
    })),
  );
  const [clip, setClip] = useState(b?.clip ?? "");
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState("");
  const items = rows.map((r) => itemFrom(r.value));
  return (
    <RecordForm
      title={record ? "Edit recipe" : "New recipe"}
      busy={busy || sending}
      error={error}
      cancel={cancel}
      submit={(v) =>
        save(
          [
            make(
              "recipe",
              {
                title: v("title"),
                servings: Number(v("servings")),
                prep: numberOrNull(v("prep")),
                cook: numberOrNull(v("cook")),
                items,
                steps: v("steps"),
                diet: v("diet"),
                storage: v("storage"),
                link: v("link"),
                clip,
              },
              record,
            ),
          ],
          done,
        )
      }
    >
      <Text
        label="Recipe name"
        name="title"
        value={b?.title}
        required
        pattern=".*\S.*"
      />
      <Text
        label="Servings it makes"
        name="servings"
        type="number"
        inputMode="decimal"
        min="0.05"
        max="100"
        step="any"
        value={b?.servings ?? 1}
        required
      />
      <Text
        label="Prep (minutes)"
        name="prep"
        type="number"
        min="1"
        max="1440"
        value={b?.prep}
      />
      <Text
        label="Cook (minutes)"
        name="cook"
        type="number"
        min="1"
        max="1440"
        value={b?.cook}
      />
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
          onClick={() =>
            set([...rows, { key: crypto.randomUUID(), value: typed() }])
          }
        >
          + Add ingredient
        </button>
      </div>
      <p role="status">Whole recipe: {totalText(total(items))}</p>
      <Long label="Instructions" name="steps" value={b?.steps} />
      <Text label="Dietary preferences" name="diet" value={b?.diet} />
      <Long label="Storage" name="storage" value={b?.storage} />
      <Text
        label="Recipe link"
        name="link"
        type="url"
        pattern="https?://.+"
        maxLength={2000}
        value={b?.link}
      />
      <div className="clip">
        <Field label="Short clip (GIF, WebP, MP4 or WebM, private to you)">
          <input
            type="file"
            accept="image/gif,image/webp,video/mp4,video/webm"
            disabled={sending}
            onChange={async (e) => {
              const [file] = e.target.files ?? [];
              if (!file) return;
              setProblem("");
              setSending(true);
              try {
                setClip(`file:${(await upload(file)).id}`);
              } catch (reason: any) {
                setProblem(reason.message);
              } finally {
                setSending(false);
              }
            }}
          />
        </Field>
        {problem && <p role="alert">{problem}</p>}
        {clip && (
          <div className="actions">
            <span>
              {media.find((m) => "file:" + m.id === clip)?.name ?? "Upload"}
            </span>
            <button type="button" onClick={() => setClip("")}>
              Remove clip
            </button>
          </div>
        )}
      </div>
    </RecordForm>
  );
}

const timed = (v: Values) => ({
  day: v("day"),
  time: v("time"),
  title: v("title"),
  note: v("note"),
});
export function DrinkForm({
  record,
  date,
  busy,
  error,
  save,
  done,
  cancel,
}: FormProps<"drink"> & { date: string }) {
  const b = record?.body;
  return (
    <RecordForm
      title={record ? "Edit drink" : "Log drink"}
      busy={busy}
      error={error}
      cancel={cancel}
      submit={(v) => {
        const figures = {
          ml: numberOrNull(v("ml")),
          sodium: numberOrNull(v("sodium")),
          potassium: numberOrNull(v("potassium")),
          magnesium: numberOrNull(v("magnesium")),
        };
        if (Object.values(figures).every((f) => f === null))
          throw Error(
            "Enter a volume or an electrolyte. Leave the rest blank.",
          );
        save([make("drink", { ...timed(v), ...figures }, record)], done);
      }}
    >
      <Text
        label="Drink or electrolyte"
        name="title"
        value={b?.title ?? "Water"}
        required
        pattern=".*\S.*"
      />
      <Num label="Volume (ml)" name="ml" min="0.1" max="20000" value={b?.ml} />
      <LogDate value={b?.day ?? date} />
      <Text
        label="Time"
        name="time"
        type="time"
        value={b?.time ?? (date === day() ? clockNow() : "")}
      />
      <Num label="Sodium (mg)" name="sodium" max="100000" value={b?.sodium} />
      <Num
        label="Potassium (mg)"
        name="potassium"
        max="100000"
        value={b?.potassium}
      />
      <Num
        label="Magnesium (mg)"
        name="magnesium"
        max="100000"
        value={b?.magnesium}
      />
      <Long label="Note" name="note" value={b?.note} />
    </RecordForm>
  );
}

export function SupplementForm({
  record,
  date,
  busy,
  error,
  save,
  done,
  cancel,
}: FormProps<"supplement"> & { date: string }) {
  const b = record?.body;
  return (
    <RecordForm
      title={record ? "Edit supplement" : "Log supplement"}
      busy={busy}
      error={error}
      cancel={cancel}
      submit={(v) =>
        save(
          [
            make(
              "supplement",
              {
                ...timed(v),
                quantity: numberOrNull(v("quantity")),
                unit: v("unit") as Bodies["supplement"]["unit"],
              },
              record,
            ),
          ],
          done,
        )
      }
    >
      <Text
        label="Supplement"
        name="title"
        value={b?.title}
        required
        pattern=".*\S.*"
      />
      <Num
        label="Quantity"
        name="quantity"
        min="0.001"
        max="1000000"
        value={b?.quantity}
      />
      <Pick label="Unit" name="unit" value={b?.unit} options={doseUnits} />
      <LogDate value={b?.day ?? date} />
      <Text
        label="Time"
        name="time"
        type="time"
        value={b?.time ?? (date === day() ? clockNow() : "")}
      />
      <Long label="Note" name="note" value={b?.note} />
    </RecordForm>
  );
}

export function IntakeForm({
  record,
  date,
  records,
  busy,
  error,
  save,
  done,
  cancel,
}: FormProps<"intake"> & { date: string }) {
  const b = record?.body;
  const [start, setStart] = useState(date);
  // The start date decides which record is saved, so name it before saving.
  const same = children(records, "intake").find((r) => r.body.from === start);
  return (
    <RecordForm
      title="Daily targets"
      heading={false}
      busy={busy}
      error={error}
      cancel={cancel}
      submit={(v) => {
        const body = {
          from: v("from"),
          ...(Object.fromEntries(
            nutrients.map((n) => [n, numberOrNull(v(n))]),
          ) as Record<Nutrient, number | null>),
          water: numberOrNull(v("water")),
          note: v("note"),
        };
        if (body.water === null && nutrients.every((n) => body[n] === null))
          throw Error("Enter at least one target. Leave the rest blank.");
        // One set for each start date. Earlier ones stay for earlier days.
        save(
          [
            {
              kind: "intake",
              id: same?.id ?? "intake-" + body.from,
              parent: null,
              archived: false,
              body,
            },
          ],
          done,
        );
      }}
    >
      <Text
        label="From"
        name="from"
        type="date"
        max="9999-12-25"
        value={date}
        onChange={(e) => setStart(e.target.value)}
        required
      />
      {start && (
        <p role="status">
          {!same
            ? "Saving adds targets from "
            : active(same)
              ? "Saving changes the targets from "
              : "Saving replaces the archived targets from "}
          {shortDate(start)}.
        </p>
      )}
      {nutrients.map((n) => (
        <Num
          key={n}
          label={`${nutrientNames[n]} (${n === "kcal" ? "kcal" : "g"})`}
          name={n}
          max="100000"
          value={b?.[n]}
        />
      ))}
      <Num
        label="Water (ml)"
        name="water"
        min="1"
        max="20000"
        value={b?.water}
      />
      <Long label="Note" name="note" value={b?.note} />
    </RecordForm>
  );
}
