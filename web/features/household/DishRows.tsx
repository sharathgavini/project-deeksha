import { useRef, useState } from "react";
import { whens, type When, type Whens } from "../../../src/contracts/buying.ts";
import type { FoodItem } from "../../../src/contracts/nutrition.ts";
import { looksMeaty, nameKey } from "../../shared/ingredients.ts";
import { plural } from "../../shared/plural.ts";
import { Field } from "../../ui/Controls.tsx";
import { VegDot } from "../nutrition/VegDot.tsx";
import { VegPick, vegText, type Veg } from "../nutrition/VegPick.tsx";
import { Items, portionText } from "../nutrition/FoodParts.tsx";
import { ItemFields, itemFrom, typed } from "../nutrition/ItemFields.tsx";
import { scale } from "../nutrition/portions.ts";
import type { Before, Known, KnownDishes } from "./knownDishes.ts";

type Row = { key: string; value: ReturnType<typeof typed> };
const rowOf = (item?: FoodItem): Row => ({
  key: crypto.randomUUID(),
  value: typed(item),
});
// One dish of a meal while it is typed.
export type Draft = {
  key: string;
  // Added by a tap, so typing starts here.
  focus?: boolean;
  // The recipe or the dish of before that it started from.
  picked: string;
  pickedName?: string;
  title: string;
  link: string;
  steps: string;
  note: string;
  servings: string;
  veg: Veg;
  // Whether the person chose it, also when they chose "Not marked".
  vegChosen: boolean;
  rows: Row[];
  typing: boolean;
  portions: Record<string, string>;
  // Whether someone typed the portions.
  touched: boolean;
  // When to buy what, as chosen in this form.
  buy: Whens;
};
export type Eater = { id: number; label: string };
export type DishTools = {
  known: KnownDishes;
  // Everyone who could eat, for the amounts of the last time.
  members: number[];
};
const partOf = (from?: Before) => ({
  title: from?.title ?? "",
  link: from?.link ?? "",
  steps: from?.steps ?? "",
  servings: String(from?.servings ?? 1),
  veg: vegText(from?.veg),
  vegChosen: false,
  rows: from?.items.map(rowOf) ?? [],
  typing: !from?.items.length,
});
// Each amount as last time, until someone types another one.
export const amounts = ({ known, members }: DishTools, from?: Before) => {
  const last =
    from && (from.portions ?? known.before.get(nameKey(from.title))?.portions);
  return Object.fromEntries(members.map((m) => [m, String(last?.[m] ?? 1)]));
};
export const draftOf = (
  tools: DishTools,
  from?: Before,
  over: Partial<Draft> = {},
): Draft => ({
  ...{ key: crypto.randomUUID(), picked: "", note: "" },
  ...partOf(from),
  ...{ portions: amounts(tools, from), touched: false, buy: {} },
  ...over,
});
export const itemsOf = (d: Draft) => d.rows.map((r) => itemFrom(r.value));
// A clear ingredient answers it, until the person does.
export const vegOfDraft = (d: Draft): Veg =>
  d.veg ||
  (!d.vegChosen &&
  [d.title, ...d.rows.map((r) => r.value.name)].some(looksMeaty)
    ? "no"
    : "");
export const makesOf = (d: Draft) =>
  Number(d.servings) > 0 ? Number(d.servings) : 1;
export const eatingOf = (d: Draft, eaters: Eater[]) =>
  eaters.reduce((sum, m) => sum + (Number(d.portions[m.id]) || 0), 0);
// The ones with a name. A row that was left empty is no dish.
export function namedOf(drafts: Draft[]) {
  const named = drafts.filter((d) => d.title.trim());
  if (drafts.some((d) => !d.title.trim() && d.rows.length))
    throw Error("Give each dish a name.");
  return named;
}

const whenTexts: Record<When, string> = {
  none: "No reminder",
  day: "That morning",
  sunday: "Sunday before",
  pantry: "Have at home",
};
const mostOffered = 6;

function Suggestions({
  known: { earlier, own },
  text,
  strict,
  pick,
}: {
  known: KnownDishes;
  text: string;
  // Whether the day is vegetarian.
  strict: boolean;
  pick: (dish: Known) => void;
}) {
  const typed = nameKey(text);
  // Some of each before anything is typed.
  const found = (
    typed
      ? [...own, ...earlier].filter((k) =>
          nameKey(k.body.title).includes(typed),
        )
      : [...earlier.slice(0, mostOffered - 2), ...own]
  )
    .filter((k) => !strict || k.body.veg)
    .slice(0, mostOffered);
  if (!found.length) return null;
  return (
    <div className="picks" role="group" aria-label="Pick a dish">
      <small>{typed ? "Matches" : "Recent"}</small>
      {found.map((k) => (
        <button type="button" key={k.id} onClick={() => pick(k)}>
          <span>
            <b>{k.body.title}</b>
            <VegDot veg={k.body.veg} />
          </span>
        </button>
      ))}
    </div>
  );
}

function DishFields({
  label,
  draft: d,
  change,
  remove,
  next,
  required,
  offering,
  strict,
  eaters,
  tools,
  whenOf,
}: {
  label: string;
  draft: Draft;
  change: (next: Partial<Draft>) => void;
  remove?: () => void;
  // Goes on with the following dish.
  next?: () => void;
  required: boolean;
  // Whether dishes of before are offered here.
  offering: boolean;
  strict: boolean;
  eaters: Eater[];
  tools: DishTools;
  // When an ingredient is bought. Without it nothing is asked.
  whenOf?: (name: string) => When;
}) {
  const items = itemsOf(d);
  const makes = makesOf(d);
  const eating = eatingOf(d, eaters);
  // Only while this one is being chosen.
  const settled = d.picked && d.title === d.pickedName;
  return (
    <div className="dish" role="group" aria-label={label}>
      <div className="named">
        <Field label={label}>
          <input
            autoFocus={d.focus}
            autoComplete="off"
            enterKeyHint={next ? "next" : undefined}
            required={required}
            pattern=".*\S.*"
            maxLength={200}
            value={d.title}
            onKeyDown={(e) => {
              if (e.key !== "Enter" || !next || e.nativeEvent.isComposing)
                return;
              e.preventDefault();
              if (d.title.trim()) next();
            }}
            onChange={(e) => {
              const title = e.target.value;
              const before = tools.known.before.get(nameKey(title));
              change({
                title,
                ...(!d.touched &&
                  !d.picked && { portions: amounts(tools, before) }),
                ...(!d.veg && before && { veg: vegText(before.veg) }),
              });
            }}
          />
        </Field>
        {remove && (
          <button
            type="button"
            aria-label={"Remove " + (d.title.trim() || label)}
            onClick={remove}
          >
            ×
          </button>
        )}
      </div>
      {offering && !settled && (
        <Suggestions
          known={tools.known}
          text={d.title}
          strict={strict}
          pick={({ id, body }) =>
            change({
              ...partOf(body),
              picked: id,
              pickedName: body.title,
              ...(!d.touched && { portions: amounts(tools, body) }),
            })
          }
        />
      )}
      {/* A log has no such mark, only what was planned. */}
      {whenOf && (
        <VegPick
          value={vegOfDraft(d)}
          onChange={(e) =>
            change({ veg: e.target.value as Veg, vegChosen: true })
          }
        />
      )}
      <details
        className="moreOptions"
        // A field that keeps the form from saving has to be seen.
        onInvalidCapture={(e) => {
          e.currentTarget.open = true;
        }}
      >
        <summary>
          Portions and ingredients
          <small>
            {[
              eaters.length > 1
                ? eaters
                    .map((m) => m.label + " " + (d.portions[m.id] || 0))
                    .join(" · ")
                : portionText(eating),
              items.length > 0 && plural(items.length, "ingredient"),
            ]
              .filter(Boolean)
              .join(" · ")}
          </small>
        </summary>
        <div className="fields">
          {eaters.map((m) => (
            <Field
              key={m.id}
              label={
                eaters.length < 2
                  ? m.label
                  : m.label === "You"
                    ? "Your portions"
                    : "Portions for " + m.label
              }
            >
              <input
                type="number"
                inputMode="decimal"
                min="0"
                max="100"
                step="any"
                required
                value={d.portions[m.id]}
                onChange={(e) =>
                  change({
                    touched: true,
                    portions: { ...d.portions, [m.id]: e.target.value },
                  })
                }
              />
            </Field>
          ))}
          {d.typing ? (
            <>
              {d.rows.length > 0 && (
                <Field label="Portions these amounts make">
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0.05"
                    max="100"
                    step="any"
                    required
                    value={d.servings}
                    onChange={(e) => change({ servings: e.target.value })}
                  />
                </Field>
              )}
              {d.rows.map((r, i) => (
                <ItemFields
                  key={r.key}
                  title={"Ingredient " + (i + 1)}
                  value={r.value}
                  change={(value) =>
                    change({
                      rows: d.rows.map((x) =>
                        x.key === r.key ? { ...x, value } : x,
                      ),
                    })
                  }
                  remove={() =>
                    change({ rows: d.rows.filter((x) => x.key !== r.key) })
                  }
                >
                  {whenOf && (
                    <Field label="When to buy">
                      <select
                        value={
                          d.buy[nameKey(r.value.name)] ?? whenOf(r.value.name)
                        }
                        disabled={!r.value.name.trim()}
                        onChange={(e) =>
                          change({
                            buy: {
                              ...d.buy,
                              [nameKey(r.value.name)]:
                                whens[e.target.selectedIndex],
                            },
                          })
                        }
                      >
                        {whens.map((w) => (
                          <option key={w} value={w}>
                            {whenTexts[w]}
                          </option>
                        ))}
                      </select>
                    </Field>
                  )}
                </ItemFields>
              ))}
              <div className="actions">
                <button
                  type="button"
                  disabled={d.rows.length >= 50}
                  onClick={() => change({ rows: [...d.rows, rowOf()] })}
                >
                  + Add ingredient
                </button>
              </div>
              <Field label="Instructions">
                <textarea
                  rows={3}
                  maxLength={20000}
                  value={d.steps}
                  onChange={(e) => change({ steps: e.target.value })}
                />
              </Field>
            </>
          ) : (
            <div className="cook">
              <p>
                {whenOf ? "To cook, " : "In "}
                {portionText(eating)}
              </p>
              <Items items={scale(items, eating / makes)} />
              <div className="actions">
                <button type="button" onClick={() => change({ typing: true })}>
                  Edit ingredients
                </button>
              </div>
            </div>
          )}
          <Field label="Note">
            <textarea
              rows={3}
              maxLength={20000}
              value={d.note}
              onChange={(e) => change({ note: e.target.value })}
            />
          </Field>
        </div>
      </details>
    </div>
  );
}

// The dishes of one meal. Typing a name and Enter goes on with the next one.
export function DishRows({
  drafts,
  set,
  label = "Dish",
  single = false,
  offerFirst = true,
  optional = false,
  ...rest
}: {
  drafts: Draft[];
  set: (change: (now: Draft[]) => Draft[]) => void;
  label?: string;
  // Whether there can be only one.
  single?: boolean;
  // Whether the first one can become another dish.
  offerFirst?: boolean;
  // Whether it can do without any.
  optional?: boolean;
} & Pick<
  Parameters<typeof DishFields>[0],
  "strict" | "eaters" | "tools" | "whenOf"
>) {
  const [last, lead] = useState<string>();
  const list = useRef<HTMLDivElement>(null);
  const add = () => {
    const draft = draftOf(rest.tools, undefined, { focus: true });
    lead(draft.key);
    set((now) => [...now, draft]);
  };
  // Dishes of before are offered where the typing goes on.
  const active = last ?? drafts[0]?.key;
  return (
    <div className="dishes" ref={list}>
      {drafts.map((d, i) => (
        <div className="dishRow" key={d.key} onFocus={() => lead(d.key)}>
          <DishFields
            {...rest}
            label={i ? "Dish " + (i + 1) : label}
            draft={d}
            change={(next) =>
              set((now) =>
                now.map((x) => (x.key === d.key ? { ...x, ...next } : x)),
              )
            }
            remove={
              drafts.length > 1 && (i > 0 || offerFirst)
                ? () => set((now) => now.filter((x) => x.key !== d.key))
                : undefined
            }
            next={
              single
                ? undefined
                : () => {
                    const next = drafts[i + 1];
                    if (!next) add();
                    else
                      list.current
                        ?.querySelectorAll<HTMLElement>(".dish > .named input")
                        [i + 1]?.focus();
                  }
            }
            required={!optional && drafts.length === 1}
            offering={d.key === active && (i > 0 || offerFirst)}
          />
        </div>
      ))}
      {!single && (
        <button
          type="button"
          className="addDish"
          disabled={drafts.length >= 20}
          onClick={() => add()}
        >
          + Dish
        </button>
      )}
    </div>
  );
}
