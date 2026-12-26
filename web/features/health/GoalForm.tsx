import { useState } from "react";
import { goalMetrics } from "../../../src/contracts/health.ts";
import type { Bodies } from "../../../src/contracts/records.ts";
import { day } from "../../shared/dates.ts";
import { Field } from "../../ui/Controls.tsx";
import { Long, RecordForm, Text } from "../../ui/RecordForm.tsx";
import { make, type FormProps } from "../../ui/recordForms.tsx";
import { goalUnit } from "./goalProgress.ts";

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
