import { symptomTimes, symptomTypes } from "../../../src/contracts/health.ts";
import type { Bodies } from "../../../src/contracts/records.ts";
import { useAccountFacts } from "../../shared/history.ts";
import { children } from "../../shared/records.ts";
import { Field } from "../../ui/Controls.tsx";
import {
  Long,
  Pick,
  RecordForm,
  Text,
  numberOrNull,
} from "../../ui/RecordForm.tsx";
import {
  LogDate,
  logDay,
  make,
  type FormProps,
} from "../../ui/recordForms.tsx";
import { Score } from "./Score.tsx";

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
  const { suggested } = useAccountFacts();
  const areas = new Set([
    ...suggested.bodyParts,
    ...children(records, "symptom").map((r) => r.body.area),
  ]);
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
        {[...areas].map((a) => (
          <option key={a} value={a} />
        ))}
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
