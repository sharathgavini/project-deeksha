import { Fragment, useEffect, useRef, useState } from "react";
import { templates } from "../../../src/contracts/plan.ts";
import {
  sites,
  type Tape,
  type Measure,
} from "../../../src/contracts/progress.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import { shift, shortDate } from "../../shared/dates.ts";
import { period, useHistory } from "../../shared/history.ts";
import type { Track } from "../../shared/records.ts";
import {
  Long,
  Pick as Choice,
  RecordForm,
  Text,
  numberOrNull,
} from "../../ui/RecordForm.tsx";
import { Loaded } from "../../ui/Loaded.tsx";
import { leave } from "../../ui/unsaved.ts";
import { format, metrics } from "./progressMetrics.ts";
import type { WeekProgress } from "./weekProgress.ts";
import { newId } from "../../shared/newId.ts";

type Saving = Pick<Track, "busy" | "error" | "save"> & { close: () => void };

// The records behind one measure, latest week first.
export function MeasureRecords({
  progress: { r },
  measure: k,
  range,
}: {
  progress: WeekProgress;
  measure: Measure;
  range: number;
}) {
  return r.weeks
    .slice(-range)
    .reverse()
    .map((w, i) => (
      <section key={i}>
        <h3>
          {range === 12
            ? new Date(r.ends[r.ends.length - 1 - i]).toLocaleDateString(
                "en-IN",
                { month: "long", year: "numeric", timeZone: "UTC" },
              )
            : "Week of " + shortDate(r.starts[r.starts.length - 1 - i])}{" "}
          · {format(k, w[k].value)}
        </h3>
        {!w[k].rows.length && <p>No records</p>}
        {w[k].rows.map((row, j) => (
          <p key={j}>
            {shortDate(row.day)} · {row.text}
          </p>
        ))}
      </section>
    ));
}

export function ReflectionForm({
  progress: { week, reflection },
  busy,
  error,
  save,
  close,
}: Saving & {
  progress: WeekProgress;
}) {
  return (
    <RecordForm
      busy={busy}
      error={error}
      cancel={close}
      heading={false}
      title="Weekly reflection"
      submit={(v) =>
        save(
          [
            {
              kind: "reflection",
              id: "reflection-" + week,
              parent: null,
              archived: false,
              body: { day: week, note: v("note") },
            },
          ],
          close,
        )
      }
    >
      <Long
        name="note"
        label="What would you like to try next week?"
        value={reflection?.body.note}
      />
    </RecordForm>
  );
}

const fieldsOn = (
  day: string,
  checks: Rec<"checkin">[],
): Record<string, string> => {
  const check = checks.find((c) => c.body.day === day);
  return {
    kg: String(check?.body.kg ?? ""),
    unit: check?.body.tape?.unit ?? "cm",
    ...Object.fromEntries(
      sites.map((s) => [s, String(check?.body.tape?.[s] ?? "")]),
    ),
    life: String(check?.body.life ?? ""),
    food: check?.body.foodComplete ? "Yes" : "No",
    type: check?.body.dayType ?? "",
  };
};

export function CheckinForm({
  checks,
  today,
  start,
  busy,
  error,
  save,
  close,
}: Saving & {
  checks: Rec<"checkin">[];
  today: string;
  // The day the form opens on.
  start: string;
}) {
  const [date, setDate] = useState(start);
  // The form starts with what is saved, so an older day has to be here first.
  const saved = useHistory(period(["review"], date));
  const loaded = saved.state === "ready";
  // The day the fields show, with what was typed before it was chosen.
  const [shown, show] = useState<{
    day: string;
    form: string;
    typed: Record<string, string>;
  }>();
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!loaded || shown?.day === date) return;
    const fresh = () => show({ day: date, form: date, typed: {} });
    const form = box.current?.querySelector("form");
    if (!shown || !form) return fresh();
    const before = fieldsOn(shown.day, checks);
    const typed = [...new FormData(form)].filter(
      ([name, value]) => value !== before[name],
    );
    if (!typed.length || checks.some((c) => c.body.day === date))
      leave(fresh, form, () => setDate(shown.day));
    else show({ ...shown, day: date, typed: Object.fromEntries(typed) as {} });
  }, [loaded, date, shown, checks]);
  const current = checks.find((c) => c.body.day === shown?.day);
  const values = shown && { ...fieldsOn(shown.day, checks), ...shown.typed };
  return (
    <>
      <label>
        Check-in date
        <input
          type="date"
          max={today}
          value={date}
          onChange={(e) => {
            if (e.target.value && e.target.validity.valid)
              setDate(e.target.value);
          }}
        />
      </label>
      <Loaded {...saved} keep>
        {values && (
          <div ref={box} hidden={!loaded}>
            {current?.archived ? (
              <>
                <p>
                  This check-in is archived. Restore it to edit its readings.
                </p>
                <button
                  disabled={busy}
                  onClick={() => save([{ ...current, archived: false }], close)}
                >
                  Restore check-in
                </button>
                {error && <p role="alert">{error}</p>}
              </>
            ) : (
              <RecordForm
                key={shown.form}
                busy={busy}
                error={error}
                cancel={close}
                heading={false}
                title="Daily check-in"
                submit={(v) =>
                  save(
                    [
                      {
                        kind: "checkin",
                        id: "checkin-" + date,
                        parent: null,
                        archived: false,
                        body: {
                          day: date,
                          kg: numberOrNull(v("kg")),
                          ...(sites.some((s) => v(s))
                            ? {
                                tape: {
                                  unit: v("unit") === "in" ? "in" : "cm",
                                  ...Object.fromEntries(
                                    sites.map((s) => [s, numberOrNull(v(s))]),
                                  ),
                                } as Tape,
                              }
                            : {}),
                          life: numberOrNull(v("life")),
                          foodComplete: v("food") === "Yes",
                          dayType: v("type"),
                        },
                      },
                    ],
                    close,
                  )
                }
              >
                <Fragment key={shown.day}>
                  <Text
                    label="Weight (kg)"
                    name="kg"
                    type="number"
                    step="any"
                    min="0.01"
                    max="1000"
                    value={values.kg}
                  />
                  <Choice
                    label="Tape unit"
                    name="unit"
                    options={["cm", "in"]}
                    value={values.unit}
                  />
                  {sites.map((s) => (
                    <Text
                      key={s}
                      label={s[0].toUpperCase() + s.slice(1)}
                      name={s}
                      type="number"
                      min="0.01"
                      max="500"
                      step="any"
                      value={values[s]}
                    />
                  ))}
                  <Text
                    label="Personal project complete (%)"
                    name="life"
                    type="number"
                    step="any"
                    min="0"
                    max="100"
                    value={values.life}
                  />
                  <Choice
                    label="Food fully logged"
                    name="food"
                    options={["No", "Yes"]}
                    value={values.food}
                  />
                  <Choice
                    label="Day type"
                    name="type"
                    options={["", ...templates]}
                    value={values.type}
                  />
                </Fragment>
                <p>
                  Leave unknown readings blank. A complete food day needs a
                  protein target and protein for every logged food.
                </p>
              </RecordForm>
            )}
            {current && !current.archived && shown.day === date && (
              <button
                disabled={busy}
                onClick={() =>
                  leave(
                    () => void save([{ ...current, archived: true }], close),
                    box.current ?? undefined,
                  )
                }
              >
                Archive check-in
              </button>
            )}
          </div>
        )}
      </Loaded>
    </>
  );
}

export function GoalForm({
  progress: { r, week, goalFor },
  measure: k,
  busy,
  error,
  save,
  close,
}: Saving & {
  progress: WeekProgress;
  measure: Measure;
}) {
  const goal = goalFor(k);
  return (
    <RecordForm
      busy={busy}
      error={error}
      cancel={close}
      heading={false}
      title="Progress goal"
      submit={(v) => {
        const start = Number(v("start")),
          target = Number(v("target"));
        if (start === target || v("from") > v("due"))
          throw Error(
            "Choose different values and a target date on or after the start.",
          );
        save(
          [
            {
              kind: "milestone",
              id: goal?.id ?? newId("milestone"),
              parent: null,
              archived: false,
              body: {
                metric: k,
                start,
                target,
                from: v("from"),
                due: v("due"),
                exercise: k === "strength" ? (r.lift?.item ?? "") : "",
              },
            },
          ],
          close,
        );
      }}
    >
      <p>
        {k === "strength" ? r.lift?.title : metrics[k].measure} ·{" "}
        {metrics[k].unit || "applications"} per weekly result
      </p>
      {["start", "target"].map((field, i) => (
        <Text
          key={field}
          label={i ? "Target" : "Starting value"}
          name={field}
          type="number"
          step="any"
          required
          min="0"
          max={metrics[k].unit === "%" ? "100" : "100000"}
          value={i ? goal?.body.target : (goal?.body.start ?? r.now[k].value)}
        />
      ))}
      <Text
        type="date"
        required
        name="from"
        label="From"
        value={goal?.body.from ?? week}
      />
      <Text
        type="date"
        required
        name="due"
        label="Target date"
        value={goal?.body.due ?? shift(week, 84)}
      />
      {goal && (
        <button
          type="button"
          disabled={busy}
          onClick={() => save([{ ...goal, archived: true }], close)}
        >
          Archive goal
        </button>
      )}
    </RecordForm>
  );
}
