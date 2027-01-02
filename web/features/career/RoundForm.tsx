import { useState } from "react";
import { outcomes } from "../../../src/contracts/career.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import { folds, instants } from "../../../src/contracts/zones.ts";
import { day } from "../../shared/dates.ts";
import type { Track } from "../../shared/records.ts";
import { Field } from "../../ui/Controls.tsx";
import { FromTo } from "../../ui/FromTo.tsx";
import { Long, Pick, RecordForm, Text } from "../../ui/RecordForm.tsx";
import { link, required } from "./careerForms.ts";
import { indiaTime } from "./interviews.ts";
import { newId } from "../../shared/newId.ts";

export function RoundForm({
  application,
  edit,
  busy,
  error,
  save,
  back,
}: Track & {
  application: string;
  edit?: Rec<"round">;
  back: () => void;
}) {
  const b = edit?.body;
  type Repeated = { key: string; time: string; moments: number[] };
  const saved: Repeated | undefined = b?.fold && {
    key: [b.day, b.time, b.zone].join(" "),
    time: b.time,
    moments: instants(b.day, b.time, b.zone),
  };
  // Set once the entered time turns out to happen twice.
  const [repeated, setRepeated] = useState(saved);
  const [slot, setSlot] = useState<{ time: string; minutes?: number }>({
    time: b?.time ?? "",
    minutes: b?.minutes ?? 60,
  });
  return (
    <RecordForm
      title={edit ? "Edit round" : "New round"}
      busy={busy}
      error={error}
      cancel={back}
      submit={(v) => {
        const zone = v("zone");
        try {
          new Intl.DateTimeFormat("en", { timeZone: zone });
        } catch {
          throw Error("Enter a time zone such as Asia/Kolkata.");
        }
        const moments = instants(v("day"), v("time"), zone);
        const fold = folds.find((f) => f === v("fold"));
        const key = [v("day"), v("time"), zone].join(" ");
        if (moments.length === 2 && (!fold || repeated?.key !== key)) {
          setRepeated({ key, time: v("time"), moments });
          throw Error(
            `Clocks go back that day, so ${v("time")} happens twice in ${zone}. Choose which one.`,
          );
        }
        if (!moments.length)
          throw Error(
            `Clocks change that day, so ${v("time")} does not exist in ${zone}. Check the interview time.`,
          );
        save(
          [
            {
              kind: "round",
              id: edit?.id ?? newId("round"),
              parent: application,
              archived: edit?.archived ?? false,
              body: {
                title: v("title"),
                day: v("day"),
                time: v("time"),
                zone,
                ...(moments.length === 2 && { fold }),
                minutes: Number(v("minutes")),
                link: v("link"),
                interviewer: v("interviewer"),
                prep: v("prep"),
                outcome: v("outcome") as (typeof outcomes)[number],
                questions: v("questions"),
                feedback: v("feedback"),
                mistakes: v("mistakes"),
              },
            },
          ],
          back,
        );
      }}
    >
      <Text label="Round" name="title" value={b?.title} {...required} />
      <Pick
        label="Outcome"
        name="outcome"
        value={b?.outcome}
        options={outcomes}
      />
      <Text
        label="Date"
        name="day"
        type="date"
        max="9999-12-25"
        value={b?.day ?? day(1)}
        required
      />
      <FromTo
        name="time"
        time={slot.time}
        minutes={slot.minutes}
        required
        endRequired
        change={(time, minutes) => setSlot({ time, minutes })}
      />
      <input type="hidden" name="minutes" value={slot.minutes ?? ""} />
      <Text
        label="Time zone"
        name="zone"
        list="zones"
        value={b?.zone ?? "Asia/Kolkata"}
        {...required}
      />
      {repeated && (
        <Field label={`Which ${repeated.time}?`}>
          <select
            key={repeated.key}
            name="fold"
            defaultValue={repeated.key === saved?.key ? b?.fold : ""}
          >
            <option value="">Choose</option>
            {folds.map((f, i) => (
              <option key={f} value={f}>
                {f}, {indiaTime(repeated.moments[i])} IST
              </option>
            ))}
          </select>
        </Field>
      )}
      <datalist id="zones">
        {Intl.supportedValuesOf("timeZone").map((z) => (
          <option key={z} value={z} />
        ))}
      </datalist>
      <Text label="Interviewer" name="interviewer" value={b?.interviewer} />
      <Text label="Meeting link" name="link" value={b?.link} {...link} />
      <Long label="Preparation" name="prep" value={b?.prep} />
      <Long label="Questions asked" name="questions" value={b?.questions} />
      <Long label="Feedback" name="feedback" value={b?.feedback} />
      <Long label="Mistakes" name="mistakes" value={b?.mistakes} />
    </RecordForm>
  );
}
