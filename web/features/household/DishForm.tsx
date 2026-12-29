import { useRef, useState } from "react";
import {
  buyingId,
  type When,
  type Whens,
} from "../../../src/contracts/buying.ts";
import type {
  Dish,
  PlannedKind,
  Shared,
} from "../../../src/contracts/household.ts";
import { mealOf, placed } from "../../../src/contracts/meals.ts";
import type { Bodies, Rec } from "../../../src/contracts/records.ts";
import { day, shortDate } from "../../shared/dates.ts";
import { mealName, suggestedMeal } from "../../shared/meals.ts";
import { nameKey } from "../../shared/ingredients.ts";
import { newId } from "../../shared/newId.ts";
import { fallsOn, partsOf, repeatText } from "../../shared/repeats.ts";
import type { Track } from "../../shared/records.ts";
import { same } from "../../shared/same.ts";
import { vegFor } from "../../shared/vegDays.ts";
import { Loaded } from "../../ui/Loaded.tsx";
import { MealPick } from "../../ui/MealPick.tsx";
import { RecordForm, Text } from "../../ui/RecordForm.tsx";
import { make } from "../../ui/recordForms.tsx";
import { vegPart } from "../../ui/VegPick.tsx";
import { totalText } from "../nutrition/ItemFields.tsx";
import { logsOf, totalOf } from "../nutrition/intake.ts";
import { scale } from "../nutrition/portions.ts";
import { ownBuying, sharedWhen, whenOf } from "./buying.ts";
import {
  DishRows,
  amounts,
  draftOf,
  eatingOf,
  itemsOf,
  makesOf,
  namedOf,
  vegOfDraft,
  type Draft,
} from "./DishRows.tsx";
import { forMe, useKnownDishes, type Before } from "./knownDishes.ts";
import {
  RepeatFields,
  endedBefore,
  repeatingOf,
  ruleOf,
} from "../../ui/RepeatFields.tsx";
import { portionOf, repeatOf } from "./meals.ts";
import { nameOf, whoText } from "./people.ts";
import { savedOf } from "./shared.ts";
import "./household.css";

// The one form that plans a meal, for both or only for this person. A name and
// Save are enough. Each dish of the meal is saved by itself, on the same day and
// for the same meal. Swapping puts another one in its place, so what was logged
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
  const b: (Omit<Dish, "day"> & { day?: string }) | undefined =
    dish?.body ??
    (repeat?.kind === "mealRepeat" ? forMe(repeat.body, me) : repeat?.body);
  const members = home?.members ?? [{ id: me, name: "" }];

  const known = useKnownDishes({ home, records });
  const tools = { known, members: members.map((m) => m.id) };
  const [suggested] = useState(() => suggestedMeal(home, records));
  const [drafts, set] = useState<Draft[]>(() => {
    const from: Before | undefined = swap ? undefined : (b ?? source?.body);
    return [
      draftOf(tools, from, {
        ...(source && {
          picked: "r" + source.id,
          pickedName: source.body.title,
        }),
        ...(b && {
          note: swap ? "" : b.note,
          touched: true,
          portions: Object.fromEntries(
            members.map((m) => [m.id, String(portionOf(b, m.id))]),
          ),
        }),
        ...(chosen && {
          touched: true,
          portions: { ...amounts(tools, from), [me]: String(chosen) },
        }),
      }),
    ];
  });
  const [when, setWhen] = useState(b?.day ?? date);
  const [alone, justMe] = useState(!home || repeat?.kind === "mealRepeat");
  const [rule, setRule] = useState(() => ruleOf(repeat?.body));
  // The repeat that this is one day of.
  const partOf = dish && home ? repeatOf(home, dish.id) : undefined;

  const eaters = alone
    ? [{ id: me, label: "Portions" }]
    : members.map((m) => ({ id: m.id, label: home ? nameOf(home, m.id) : "" }));
  // The people for whom the chosen day is vegetarian.
  const strict = when ? vegFor(home, when, alone ? me : undefined) : [];
  const offers = (swap || !dish) && !repeat;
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
        const named = namedOf(drafts);
        const day = v("day");
        const again = repeatingOf(rule, day, singles(day));
        // Without earlier days the repeat itself changes.
        const kept = repeat && date <= repeat.body.from ? repeat.id : undefined;
        const bodies = named.map((d) => {
          const eating = eatingOf(d, eaters);
          if (!eating)
            throw Error("Give at least one person a portion of each dish.");
          return {
            d,
            eating,
            body: {
              time: v("time"),
              ...placed(v("meal")),
              ...vegPart(vegOfDraft(d)),
              title: d.title.trim(),
              steps: d.steps.trim(),
              note: d.note.trim(),
            },
          };
        });
        // What was chosen here, where it is not what would be told anyway.
        const bought: Whens = {};
        for (const d of named)
          for (const { name } of itemsOf(d)) {
            const choice = d.buy[nameKey(name)];
            if (choice && choice !== whenOf(name, home, records, alone))
              bought[nameKey(name)] = choice;
          }
        const reminds = Object.keys(bought).length > 0;
        if (alone) {
          const meals = bodies.map(({ d, eating, body }, i): Rec => {
            const meal: Omit<Bodies["meal"], "day"> = {
              ...body,
              portions: eating,
              items: scale(itemsOf(d), eating / makesOf(d)).map((item) => ({
                ...item,
                portioned: true as const,
              })),
              origin: "recipe",
            };
            if (!again)
              return make(
                "meal",
                { ...meal, day },
                undefined,
                d.picked.startsWith("r") ? d.picked.slice(1) : null,
              );
            const row = make("mealRepeat", { ...meal, ...again });
            return kept && !i ? { ...row, id: kept } : row;
          });
          const old =
            repeat?.kind === "mealRepeat" && !(kept && again)
              ? [endedBefore(repeat, date)]
              : [];
          const mine = ownBuying(records);
          void save(
            [
              ...old,
              ...meals,
              ...(reminds
                ? [
                    {
                      ...{ kind: "buying" as const, id: buyingId },
                      ...{ parent: null, archived: false },
                      body: {
                        when: { ...mine?.when, ...bought },
                        got: mine?.got ?? {},
                      },
                    },
                  ]
                : []),
            ],
            done,
          );
          return;
        }
        // A day of a repeat that moves leaves its own day empty.
        const moved = dish && day !== dish.body.day && !!partOf;
        // A meal that starts to repeat becomes the first day of the repeat. It
        // stays by itself when it was logged, or when no day of it is that one.
        const stays =
          !!again &&
          !!dish &&
          !swap &&
          (!fallsOn(again, day) ||
            logsOf(records, dish.id, dish.body.day).length > 0);
        const changes = bodies.flatMap(
          ({ d, body }, i): Shared<PlannedKind>[] => {
            const shared = {
              ...body,
              servings: makesOf(d),
              items: itemsOf(d),
              link: d.link.trim(),
              portions: {
                ...(!i && b?.portions),
                ...Object.fromEntries(
                  members.map((m) => [m.id, Number(d.portions[m.id]) || 0]),
                ),
              },
            };
            const first = !i && dish && !swap && !moved ? dish : undefined;
            const one = (id: string): Shared<"dish"> => ({
              ...{ kind: "dish", id, archived: false },
              body: { ...shared, day },
            });
            if (!again) return [one(first?.id ?? newId("dish"))];
            const apart = stays && !!first;
            return [
              ...(apart ? [one(first.id)] : []),
              {
                ...{ kind: "repeat", archived: false },
                id: (!i && kept) || newId("repeat"),
                body: {
                  ...shared,
                  ...again,
                  ...(apart &&
                    fallsOn(again, day) && { skip: [...again.skip, day] }),
                },
              },
            ];
          },
        );
        const old: Shared<PlannedKind>[] =
          current && (swap || moved || (again && !stays))
            ? [{ ...current, archived: true }]
            : repeat?.kind === "repeat" && !(kept && again)
              ? [endedBefore(repeat, date)]
              : [];
        share(
          [
            ...old,
            ...changes,
            ...(reminds
              ? [
                  {
                    ...{ kind: "buy" as const, id: buyingId, archived: false },
                    body: { when: { ...sharedWhen(home), ...bought } },
                  },
                ]
              : []),
          ],
          done,
          opened,
        );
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
      {offers && (
        <Loaded
          {...known.all}
          failed="Could not load the dishes planned before."
        />
      )}
      <DishRows
        drafts={drafts}
        set={set}
        label={swap ? "Swap for" : "Dish"}
        single={swap}
        offerFirst={offers}
        strict={strict.length > 0}
        eaters={eaters}
        tools={tools}
        whenOf={(name): When => whenOf(name, home, records, alone)}
      />
      <div className="mealWhen">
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
        <Text label="Time (optional)" name="time" type="time" value={b?.time} />
      </div>
      {strict.length > 0 && (
        <p role="status">
          Vegetarian day for{" "}
          {strict.map((m) => (m.id === me ? "you" : m.name)).join(" and ")}.{" "}
          {offers && "Only dishes marked vegetarian are offered. "}
          {drafts.every((d) => vegOfDraft(d) === "yes")
            ? ""
            : rule.often
              ? "A repeat that is not marked vegetarian skips such days."
              : drafts.length > 1
                ? "Not every dish is marked vegetarian. You can still save it."
                : "This meal is not marked vegetarian. You can still save it."}
        </p>
      )}
      {partOf && !partOf.archived ? (
        <p>
          {repeatText(partOf.body)}. This changes one day. To change the others,
          go back and choose “Change from this day on”.
        </p>
      ) : (
        !swap && <RepeatFields rule={rule} change={setRule} />
      )}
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
      {drafts.some((d) => d.rows.length) && (
        <p role="status">
          {alone ? "" : "One portion: "}
          {totalText(
            totalOf(
              drafts
                .filter((d) => d.title.trim() || d.rows.length)
                .map((d) => ({
                  items: scale(
                    itemsOf(d),
                    (alone ? eatingOf(d, eaters) : 1) / makesOf(d),
                  ),
                })),
            ),
          )}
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
