import { useState } from "react";
import type { SetLog } from "../../../src/contracts/exercises.ts";
import type { Bodies, Rec } from "../../../src/contracts/records.ts";
import {
  progressStates,
  type PlanStep,
} from "../../../src/contracts/routines.ts";
import type { Track } from "../../shared/records.ts";
import {
  Long,
  Pick,
  RecordForm,
  Text,
  numberOrNull,
} from "../../ui/RecordForm.tsx";
import { SetFields, setRows, setsFrom } from "../health/SetFields.tsx";
import { useLastTime } from "../health/lastTime.ts";
import { isExercise } from "../health/sessions.ts";
import { logDay, logOf, plannedOf, progress, size } from "./steps.ts";

export function StepForm({
  plan,
  blockDay,
  step,
  records,
  busy,
  error,
  save,
  back,
  next,
}: Track & {
  plan: Rec<"plan">;
  blockDay: string;
  step: PlanStep;
  back: () => void;
  // Set while a routine is running, and called once the step is saved.
  next?: () => void;
}) {
  const entry = logOf(records, plan, step.key)?.body;
  const exercise = isExercise(records, step);
  const logged = logDay(entry, blockDay);
  const [date, setDate] = useState(logged);
  const { last, ...looking } = useLastTime(records, plan, step, date, exercise);
  const planned = plannedOf(step);
  const [rows, setSets] = useState(() => setRows(entry?.sets, planned));
  const [picked, setUnit] = useState<SetLog["unit"] | undefined>(
    entry?.sets?.[0]?.unit,
  );
  const unit =
    picked ??
    (planned?.load != null ? planned.unit : undefined) ??
    last?.body.sets?.[0]?.unit ??
    "kg";
  const state =
    entry && (!next || entry.state !== "Pending")
      ? entry.state
      : next
        ? "Done"
        : "Partial";
  return (
    <RecordForm
      title={"Log " + step.title}
      heading={!next}
      action={next ? "Save and continue" : "Save"}
      extra={
        next && (
          <button name="skip" value="1" formNoValidate disabled={busy}>
            Skip step
          </button>
        )
      }
      busy={busy}
      error={error}
      cancel={back}
      submit={(v) =>
        save(
          [
            progress(
              plan,
              step.key,
              // Skipping leaves out what was typed but keeps an earlier log.
              v("skip")
                ? { ...entry, state: "Skipped", day: logged }
                : {
                    ...entry,
                    state: v("state") as Bodies["progress"]["state"],
                    actual: v("actual"),
                    note: v("note"),
                    day: v("day"),
                    ...(exercise && {
                      sets: setsFrom(rows, unit),
                      discomfort: numberOrNull(v("discomfort")),
                    }),
                  },
            ),
          ],
          next ?? back,
        )
      }
    >
      {/* A running routine shows them above this form. */}
      {!next && step.instructions && (
        <p className="note">{step.instructions}</p>
      )}
      {!next && step.link && (
        <p>
          <a href={step.link} target="_blank" rel="noreferrer">
            Open resource
          </a>
        </p>
      )}
      <Pick label="State" name="state" value={state} options={progressStates} />
      <Text
        label="Date"
        name="day"
        type="date"
        max="9999-12-25"
        value={logged}
        onChange={(e) => setDate(e.target.value)}
        required
      />
      {exercise && last?.body.sets?.length && !entry?.sets?.length ? (
        <div className="actions">
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              const previous = last.body.sets!;
              setUnit(previous[0]?.unit ?? unit);
              setSets(setRows(previous, planned));
            }}
          >
            Use last session
          </button>
        </div>
      ) : null}
      {exercise && (
        <SetFields
          rows={rows}
          change={(next) => {
            setSets(next);
            // A new date never changes the unit of what is typed.
            setUnit(unit);
          }}
          unit={unit}
          pickUnit={setUnit}
          plan={planned}
          last={last?.body}
          looking={looking}
          discomfort={entry?.discomfort}
        />
      )}
      <Text
        label={"Actual" + (size(step) ? " (planned " + size(step) + ")" : "")}
        name="actual"
        value={entry?.actual}
      />
      <Long label="Note" name="note" value={entry?.note} />
    </RecordForm>
  );
}
