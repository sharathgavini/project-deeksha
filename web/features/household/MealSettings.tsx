import { useRef, useState } from "react";
import type { Home, Shared } from "../../../src/contracts/household.ts";
import {
  mealTimes,
  mealTimesId,
  mealTypes,
  offeredMeals,
} from "../../shared/meals.ts";
import { day } from "../../shared/dates.ts";
import {
  chosenFrom,
  vegDaysOf,
  vegWeekdays,
  weekdayName,
} from "../../shared/vegDays.ts";
import { newId } from "../../shared/newId.ts";
import { children, type Track } from "../../shared/records.ts";
import { same } from "../../shared/same.ts";
import { Field } from "../../ui/Controls.tsx";
import { Weekdays } from "../../ui/Weekdays.tsx";
import { RecordForm, Text } from "../../ui/RecordForm.tsx";

const parts = ["Your times", "Names", "Vegetarian"] as const;
// The meals of a day. Names and order belong to the household, times to one
// person, so each part is saved by itself.
export default function MealSettings(
  track: Track & { home: Home; close: () => void },
) {
  const [view, show] = useState<(typeof parts)[number]>("Your times");
  return (
    <>
      <div className="views" role="group" aria-label="Meal settings">
        {parts.map((p) => (
          <button key={p} aria-pressed={p === view} onClick={() => show(p)}>
            {p}
          </button>
        ))}
      </div>
      {view === "Your times" ? (
        <Times {...track} />
      ) : view === "Names" ? (
        <Names {...track} />
      ) : (
        <Vegetarian {...track} />
      )}
    </>
  );
}

function Vegetarian({
  home,
  busy,
  error,
  share,
  close,
}: Track & { home: Home; close: () => void }) {
  const today = day();
  const saved = vegDaysOf(home, home.me);
  const [days, set] = useState(() => vegWeekdays(home, home.me, today));
  const opened = useRef<Shared[]>(saved ? [saved] : []);
  return (
    <RecordForm
      title="Your vegetarian days"
      heading={false}
      busy={busy}
      error={error}
      cancel={close}
      submit={() =>
        share(
          [
            {
              ...{ kind: "vegDays", id: String(home.me), archived: false },
              body: { sets: chosenFrom(saved?.body.sets ?? [], days, today) },
            },
          ],
          close,
          opened,
        )
      }
    >
      <p>
        No eggs, meat or fish on these weekdays. Milk is fine. A shared meal
        follows the days of everyone in the household.
      </p>
      <Weekdays label="Your vegetarian days" days={days} change={set} />
      {home.members
        .filter((m) => m.id !== home.me)
        .map((m) => (
          <p key={m.id}>
            {m.name}:{" "}
            {vegWeekdays(home, m.id, today).map(weekdayName).join(", ") ||
              "no vegetarian days"}
          </p>
        ))}
      <p>
        From today on. A repeating meal skips such a day unless it is marked
        vegetarian. Everything planned by hand stays.
      </p>
    </RecordForm>
  );
}

function Times({
  home,
  records,
  busy,
  error,
  save,
  close,
}: Track & { home: Home; close: () => void }) {
  const times = mealTimes(records);
  const saved = children(records, "mealTimes").find(
    (r) => r.id === mealTimesId,
  );
  const meals = offeredMeals(home);
  return (
    <RecordForm
      title="Your meal times"
      heading={false}
      busy={busy}
      error={error}
      cancel={close}
      submit={(v) =>
        save(
          [
            {
              kind: "mealTimes",
              id: mealTimesId,
              parent: null,
              archived: false,
              body: {
                times: {
                  ...saved?.body.times,
                  ...Object.fromEntries(meals.map((m) => [m.id, v(m.id)])),
                },
              },
            },
          ],
          close,
        )
      }
    >
      <p>
        Only for you. A new meal or food log starts with the meal whose time is
        nearest.
      </p>
      {meals.map((m) => (
        <Text
          key={m.id}
          label={m.name}
          name={m.id}
          type="time"
          value={times[m.id]}
        />
      ))}
    </RecordForm>
  );
}

function Names({
  home,
  busy,
  error,
  share,
  close,
}: Track & { home: Home; close: () => void }) {
  const [before] = useState(() => mealTypes(home));
  const [rows, set] = useState(before);
  // What is saved of them now, to notice a change of the other person.
  const opened = useRef(home.shared.filter((s) => s.kind === "slot"));
  const swap = (i: number, by: number) => {
    const next = [...rows];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    set(next);
  };
  const change = (id: string, part: object) =>
    set(rows.map((r) => (r.id === id ? { ...r, ...part } : r)));
  return (
    <RecordForm
      title="Names and order"
      heading={false}
      busy={busy}
      error={error}
      cancel={close}
      submit={() => {
        if (rows.every((r) => r.hidden)) throw Error("Show at least one meal.");
        const changes = rows
          .map(({ id, name, hidden }, i): Shared<"slot"> => ({
            ...{ kind: "slot", id, archived: false },
            body: { name: name.trim(), order: i + 1, hidden },
          }))
          .filter(({ id, body }) => {
            const old = before.find((m) => m.id === id);
            return !same(old, { id, ...body });
          });
        if (changes.length) share(changes, close, opened);
        else close();
      }}
    >
      <p>
        {home.members.length > 1
          ? "The same for both of you."
          : "The same for anyone who joins your household."}{" "}
        Another name or a hidden meal keeps everything planned and logged.
      </p>
      {rows.map((r, i) => (
        <fieldset key={r.id}>
          <legend>
            Meal {i + 1}
            {r.hidden && ", hidden"}
          </legend>
          <Field label="Name">
            <input
              required
              pattern=".*\S.*"
              maxLength={40}
              value={r.name}
              onChange={(e) => change(r.id, { name: e.target.value })}
            />
          </Field>
          <div className="actions">
            <button
              type="button"
              disabled={!i}
              aria-label={`Move ${r.name} up`}
              onClick={() => swap(i, -1)}
            >
              Up
            </button>
            <button
              type="button"
              disabled={i === rows.length - 1}
              aria-label={`Move ${r.name} down`}
              onClick={() => swap(i, 1)}
            >
              Down
            </button>
            <button
              type="button"
              aria-label={(r.hidden ? "Show " : "Hide ") + r.name}
              onClick={() => change(r.id, { hidden: !r.hidden })}
            >
              {r.hidden ? "Show" : "Hide"}
            </button>
          </div>
        </fieldset>
      ))}
      <div className="actions">
        <button
          type="button"
          disabled={rows.length >= 20}
          onClick={() =>
            set([
              ...rows,
              { id: newId("slot"), name: "", order: 0, hidden: false },
            ])
          }
        >
          + Add a meal
        </button>
      </div>
    </RecordForm>
  );
}
