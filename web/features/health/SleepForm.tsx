import { useState } from "react";
import { day } from "../../shared/dates.ts";
import { period, useHistory } from "../../shared/history.ts";
import { children } from "../../shared/records.ts";
import { Field } from "../../ui/Controls.tsx";
import { Long, RecordForm, Text, numberOrNull } from "../../ui/RecordForm.tsx";
import { LogDate, type FormProps } from "../../ui/recordForms.tsx";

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
  // An older night has to be here to be seen as logged already.
  const [night, setNight] = useState(b?.day ?? day());
  useHistory(night ? period(["training"], night) : null);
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
      <LogDate
        label="Morning you woke up"
        value={b?.day ?? day()}
        onChange={(e) => setNight(e.target.value)}
      />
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
