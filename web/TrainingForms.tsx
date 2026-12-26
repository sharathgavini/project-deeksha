import { useEffect, useState } from "react";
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
  children,
  goalMetrics,
  loadUnits,
  symptomTimes,
  symptomTypes,
  type Bodies,
  type Rec,
  type SetLog,
  type Track,
} from "./track";
import { changeText, goalUnit, plannedSets, sessionText } from "./training";
import "./training.css";

export type FormProps<K extends Rec["kind"]> = Track & {
  record?: Rec<K>;
  // The agenda block it belongs to.
  entry?: { id: string; date: string };
  done: () => void;
  cancel: () => void;
};
export const make = <K extends Rec["kind"]>(
  kind: K,
  body: Bodies[K],
  record?: Rec<K>,
  parent: string | null = null,
) =>
  ({
    kind,
    id: record?.id ?? crypto.randomUUID(),
    parent: record?.parent ?? parent,
    archived: record?.archived ?? false,
    body,
  }) as Rec;
// Logs are for days that have come.
const logDay = (date?: string) => (date && date < day() ? date : day());
export const LogDate = ({
  value,
  label = "Date",
}: {
  value: string;
  label?: string;
}) => (
  <Text
    label={label}
    name="day"
    type="date"
    max={day()}
    value={value}
    required
  />
);

function RideFields({
  body,
}: {
  body?: Bodies["ride"] | Bodies["rideTarget"];
}) {
  return (
    <>
      <Text
        label="Distance (km)"
        name="km"
        type="number"
        inputMode="decimal"
        min="0"
        max="2000"
        step="any"
        value={body?.km}
      />
      <Text
        label="Duration (minutes)"
        name="minutes"
        type="number"
        min="1"
        max="1440"
        value={body?.minutes}
      />
      <Text
        label="Average power (W)"
        name="power"
        type="number"
        min="0"
        max="2500"
        value={body?.power}
      />
    </>
  );
}
function rideValues(v: Values) {
  const values = {
    km: numberOrNull(v("km")),
    minutes: numberOrNull(v("minutes")),
    power: numberOrNull(v("power")),
    note: v("note"),
  };
  if (values.km === null && values.minutes === null && values.power === null)
    throw Error(
      "Enter a distance, a duration or a power. Leave the rest blank.",
    );
  return values;
}

export function RideForm({
  record,
  entry,
  done,
  cancel,
  busy,
  error,
  save,
}: FormProps<"ride">) {
  const b = record?.body;
  return (
    <RecordForm
      title={record ? "Edit ride" : "Log ride"}
      busy={busy}
      error={error}
      cancel={cancel}
      submit={(v) =>
        save(
          [
            make(
              "ride",
              {
                ...rideValues(v),
                day: v("day"),
                time: v("time"),
                entry: b?.entry ?? entry?.id ?? "",
              },
              record,
            ),
          ],
          done,
        )
      }
    >
      <LogDate value={b?.day ?? logDay(entry?.date)} />
      <Text label="Start time" name="time" type="time" value={b?.time} />
      <RideFields body={b} />
      <Long label="Note" name="note" value={b?.note} />
    </RecordForm>
  );
}

export function TargetForm({
  record,
  entry,
  done,
  cancel,
  busy,
  error,
  save,
}: FormProps<"rideTarget"> & { entry: { id: string; date: string } }) {
  return (
    <RecordForm
      title="Ride target"
      busy={busy}
      error={error}
      cancel={cancel}
      submit={(v) =>
        save(
          [
            make(
              "rideTarget",
              { ...rideValues(v), entry: entry.id, day: entry.date || day() },
              record,
            ),
          ],
          done,
        )
      }
    >
      <RideFields body={record?.body} />
      <Long label="Note" name="note" value={record?.body.note} />
    </RecordForm>
  );
}

export function FtpForm({
  record,
  done,
  cancel,
  busy,
  error,
  save,
}: FormProps<"ftp">) {
  const b = record?.body;
  return (
    <RecordForm
      title={record ? "Edit FTP" : "Log FTP"}
      busy={busy}
      error={error}
      cancel={cancel}
      submit={(v) =>
        save(
          [
            make(
              "ftp",
              { day: v("day"), watts: Number(v("watts")), note: v("note") },
              record,
            ),
          ],
          done,
        )
      }
    >
      <LogDate label="Valid from" value={b?.day ?? day()} />
      <Text
        label="FTP (W)"
        name="watts"
        type="number"
        min="1"
        max="2500"
        value={b?.watts}
        required
      />
      <Long label="Note" name="note" value={b?.note} />
    </RecordForm>
  );
}

export function GoalForm({
  record,
  done,
  cancel,
  busy,
  error,
  save,
}: FormProps<"goal">) {
  const b = record?.body;
  const [metric, pick] = useState<Bodies["goal"]["metric"]>(
    b?.metric ?? "Ride distance",
  );
  // Sleep is entered in hours and kept in minutes, like the nights.
  const scale = metric === "Sleep" ? 60 : 1;
  return (
    <RecordForm
      title={record ? "Edit goal" : "New goal"}
      busy={busy}
      error={error}
      cancel={cancel}
      submit={(v) =>
        save(
          [
            make(
              "goal",
              {
                metric,
                value: Math.round(Number(v("value")) * scale * 100) / 100,
                from: v("from"),
                due: v("due"),
                note: v("note"),
              },
              record,
            ),
          ],
          done,
        )
      }
    >
      <Field label="Goal">
        <select
          value={metric}
          onChange={(e) => pick(goalMetrics[e.target.selectedIndex])}
        >
          {goalMetrics.map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
      </Field>
      <Text
        key={metric}
        label={`Target (${scale === 60 ? "hours a night" : goalUnit[metric]})`}
        name="value"
        type="number"
        inputMode="decimal"
        min={scale === 60 ? "0.25" : "1"}
        max={scale === 60 ? "24" : "100000"}
        step="any"
        value={b?.metric === metric ? b.value / scale : ""}
        required
      />
      <Text
        label="From"
        name="from"
        type="date"
        max="9999-12-25"
        value={b?.from ?? day()}
        required
      />
      <Text
        label="Aim to reach it by"
        name="due"
        type="date"
        max="9999-12-25"
        value={b?.due}
      />
      <Long label="Note" name="note" value={b?.note} />
    </RecordForm>
  );
}

export function SleepForm({
  record,
  done,
  cancel,
  records,
  busy,
  error,
  save,
}: FormProps<"sleep">) {
  const b = record?.body;
  return (
    <RecordForm
      title={record ? "Edit sleep" : "Log sleep"}
      busy={busy}
      error={error}
      cancel={cancel}
      submit={(v) => {
        const id = "sleep-" + v("day");
        const other = children(records, "sleep").find((r) => r.id === id);
        if (other && other.id !== record?.id)
          throw Error(
            other.archived
              ? "This night is archived. Restore it, then edit it."
              : "This night is already logged. Edit that entry instead.",
          );
        const minutes = Number(v("hours")) * 60 + Number(v("minutes"));
        if (!v("hours") && !v("minutes"))
          throw Error("Enter how long you slept. Use 0 only for no sleep.");
        if (minutes > 1440) throw Error("Enter 24 hours or less.");
        save(
          [
            // The night is part of the ID, so another date is a new record.
            ...(record && record.id !== id
              ? [{ ...record, archived: true }]
              : []),
            {
              kind: "sleep",
              id,
              parent: null,
              archived: false,
              body: {
                day: v("day"),
                minutes,
                bed: v("bed"),
                wake: v("wake"),
                quality: numberOrNull(v("quality")),
                note: v("note"),
              },
            },
          ],
          done,
        );
      }}
    >
      <LogDate label="Morning you woke up" value={b?.day ?? day()} />
      <Field label="Quality (1 to 5)">
        <select name="quality" defaultValue={b?.quality ?? ""}>
          <option value="">Not rated</option>
          {[1, 2, 3, 4, 5].map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
      </Field>
      <Text
        label="Hours asleep"
        name="hours"
        type="number"
        min="0"
        max="24"
        value={b && Math.floor(b.minutes / 60)}
      />
      <Text
        label="Minutes"
        name="minutes"
        type="number"
        min="0"
        max="59"
        value={b && b.minutes % 60}
      />
      <Text label="In bed" name="bed" type="time" value={b?.bed} />
      <Text label="Got up" name="wake" type="time" value={b?.wake} />
      <Long label="Note" name="note" value={b?.note} />
    </RecordForm>
  );
}

const Score = ({
  label,
  name,
  value,
}: {
  label: string;
  name: string;
  value?: number | null;
}) => (
  <Field label={label + " (0 to 10)"}>
    <select name={name} defaultValue={value ?? ""}>
      <option value="">Not rated</option>
      {Array.from({ length: 11 }, (_, n) => (
        <option key={n} value={n}>
          {n === 0 ? "0 · none" : n}
        </option>
      ))}
    </select>
  </Field>
);

export function SymptomForm({
  record,
  entry,
  done,
  cancel,
  records,
  busy,
  error,
  save,
}: FormProps<"symptom">) {
  const b = record?.body;
  return (
    <RecordForm
      title={record ? "Edit symptom" : "Log symptom"}
      busy={busy}
      error={error}
      cancel={cancel}
      submit={(v) =>
        save(
          [
            make(
              "symptom",
              {
                day: v("day"),
                time: v("time"),
                area: v("area"),
                type: v("type") as Bodies["symptom"]["type"],
                severity: numberOrNull(v("severity")),
                when: v("when") as Bodies["symptom"]["when"],
                entry: b?.entry ?? entry?.id ?? "",
                note: v("note"),
              },
              record,
            ),
          ],
          done,
        )
      }
    >
      <Text
        label="Body part"
        name="area"
        list="bodyParts"
        value={b?.area}
        required
        pattern=".*\S.*"
      />
      <datalist id="bodyParts">
        {[...new Set(children(records, "symptom").map((r) => r.body.area))].map(
          (a) => (
            <option key={a} value={a} />
          ),
        )}
      </datalist>
      <Pick
        label="Symptom"
        name="type"
        value={b?.type}
        options={symptomTypes}
      />
      <Score label="Severity" name="severity" value={b?.severity} />
      <Field label="When">
        <select name="when" defaultValue={b?.when ?? ""}>
          <option value="">Not given</option>
          {symptomTimes.map((w) => (
            <option key={w}>{w}</option>
          ))}
        </select>
      </Field>
      <LogDate value={b?.day ?? logDay(entry?.date)} />
      <Text label="Time" name="time" type="time" value={b?.time} />
      <Long label="Note" name="note" value={b?.note} />
    </RecordForm>
  );
}

// Sets as they are typed. Blank stays blank until something is entered.
export type SetRow = {
  key: string;
  reps: string;
  load: string;
  seconds: string;
};
const row = (s?: Partial<SetLog>): SetRow => ({
  key: crypto.randomUUID(),
  reps: String(s?.reps ?? ""),
  load: String(s?.load ?? ""),
  seconds: String(s?.seconds ?? ""),
});
export const setRows = (saved: SetLog[] | undefined, amount: string) =>
  saved?.length
    ? saved.map(row)
    : Array.from({ length: plannedSets(amount)?.sets ?? 1 }, () => row());
export const setsFrom = (rows: SetRow[], unit: SetLog["unit"]): SetLog[] =>
  rows
    .map((r) => ({
      reps: numberOrNull(r.reps),
      load: numberOrNull(r.load),
      unit,
      seconds: numberOrNull(r.seconds),
    }))
    .filter((s) => s.reps !== null || s.load !== null || s.seconds !== null);

export function SetFields({
  rows,
  change,
  unit,
  pickUnit,
  amount,
  last,
  discomfort,
}: {
  rows: SetRow[];
  change: (rows: SetRow[]) => void;
  unit: SetLog["unit"];
  pickUnit: (unit: SetLog["unit"]) => void;
  amount: string;
  last?: Bodies["progress"];
  discomfort?: number | null;
}) {
  const plan = plannedSets(amount);
  const columns = [
    ["reps", "Reps", "1000", "1"],
    ["load", `Load (${unit})`, "2000", "any"],
    ["seconds", "Hold (s)", "86400", "1"],
  ] as const;
  const now = setsFrom(rows, unit);
  const against =
    last?.sets?.length && now.length ? changeText(now, last.sets) : "";
  return (
    <>
      <div className="sets" role="group" aria-label="Sets">
        <p className="lastTime">
          {last
            ? `Last time, ${shortDate(last.day)}: ${sessionText(last)}`
            : "No earlier session of this exercise."}
        </p>
        <div className="setRow setHead" aria-hidden="true">
          <span>Set</span>
          {columns.map(([key, label]) => (
            <span key={key}>{label}</span>
          ))}
          <span />
        </div>
        {rows.map((r, i) => (
          <div className="setRow" key={r.key}>
            <span>{i + 1}</span>
            {columns.map(([key, label, max, step]) => (
              <input
                key={key}
                type="number"
                inputMode={step === "any" ? "decimal" : "numeric"}
                min="0"
                max={max}
                step={step}
                aria-label={`Set ${i + 1} ${label}`}
                placeholder={
                  key !== "load" && plan?.[key] ? String(plan[key]) : ""
                }
                value={r[key]}
                onChange={(e) =>
                  change(
                    rows.map((x) =>
                      x.key === r.key ? { ...x, [key]: e.target.value } : x,
                    ),
                  )
                }
              />
            ))}
            <button
              type="button"
              aria-label={`Remove set ${i + 1}`}
              onClick={() => change(rows.filter((x) => x.key !== r.key))}
            >
              ×
            </button>
          </div>
        ))}
        <div className="actions">
          <button
            type="button"
            disabled={rows.length >= 30}
            onClick={() => change([...rows, row()])}
          >
            + Add set
          </button>
          {!!last?.sets?.length && (
            <button
              type="button"
              onClick={() => {
                change(last.sets!.map(row));
                pickUnit(last.sets![0].unit);
              }}
            >
              Fill from last time
            </button>
          )}
          {plan && (
            <button
              type="button"
              onClick={() =>
                change(
                  Array.from({ length: plan.sets }, (_, i) => ({
                    ...(rows[i] ?? row()),
                    reps: String(plan.reps ?? ""),
                    seconds: String(plan.seconds ?? ""),
                  })),
                )
              }
            >
              Fill as planned
            </button>
          )}
        </div>
        <p className="lastTime" role="status">
          {against && "Against last time: " + against}
        </p>
      </div>
      <Field label="Load unit">
        <select
          value={unit}
          onChange={(e) => pickUnit(loadUnits[e.target.selectedIndex])}
        >
          {loadUnits.map((u) => (
            <option key={u}>{u}</option>
          ))}
        </select>
      </Field>
      <Score label="Discomfort" name="discomfort" value={discomfort} />
    </>
  );
}

// Counts against the clock, so a phone that sleeps still shows the right time.
export function RestTimer() {
  const [length, setLength] = useState(90);
  const [end, setEnd] = useState<number>();
  const [now, tick] = useState(0);
  const left = end ? Math.max(0, Math.ceil((end - now) / 1000)) : 0;
  const resting = left > 0;
  useEffect(() => {
    if (!resting) return;
    const timer = setInterval(() => tick(Date.now()), 250);
    return () => clearInterval(timer);
  }, [resting]);
  return (
    <div className="rest" role="group" aria-label="Rest timer">
      <Field label="Rest">
        <select
          value={length}
          disabled={resting}
          onChange={(e) => setLength(Number(e.target.value))}
        >
          {[30, 45, 60, 90, 120, 180, 300].map((s) => (
            <option key={s} value={s}>
              {s} s
            </option>
          ))}
        </select>
      </Field>
      <button
        type="button"
        onClick={() => {
          tick(Date.now());
          setEnd(resting ? undefined : Date.now() + length * 1000);
        }}
      >
        {resting ? "Stop rest" : "Start rest"}
      </button>
      {resting && (
        <time role="timer" aria-label="Rest left">
          {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
        </time>
      )}
      <span role="status">{end && !resting ? "Rest over" : ""}</span>
    </div>
  );
}
