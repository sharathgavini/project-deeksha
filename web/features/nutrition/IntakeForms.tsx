import { useState } from "react";
import {
  doseUnits,
  nutrients,
  type Nutrient,
} from "../../../src/contracts/nutrition.ts";
import type { Bodies } from "../../../src/contracts/records.ts";
import { clockNow } from "../../shared/clock.ts";
import { day, shortDate } from "../../shared/dates.ts";
import { active, children } from "../../shared/records.ts";
import {
  Long,
  Pick,
  RecordForm,
  Text,
  numberOrNull,
  type Values,
} from "../../ui/RecordForm.tsx";
import { LogDate, make, type FormProps } from "../../ui/recordForms.tsx";
import { Num } from "./ItemFields.tsx";
import { nutrientNames } from "./intake.ts";
import "./nutrition.css";

const timed = (v: Values) => ({
  day: v("day"),
  time: v("time"),
  title: v("title"),
  note: v("note"),
});
export function DrinkForm({
  record,
  date,
  busy,
  error,
  save,
  done,
  cancel,
}: FormProps<"drink"> & { date: string }) {
  const b = record?.body;
  return (
    <RecordForm
      title={record ? "Edit drink" : "Log drink"}
      busy={busy}
      error={error}
      cancel={cancel}
      submit={(v) => {
        const figures = {
          ml: numberOrNull(v("ml")),
          sodium: numberOrNull(v("sodium")),
          potassium: numberOrNull(v("potassium")),
          magnesium: numberOrNull(v("magnesium")),
        };
        if (Object.values(figures).every((f) => f === null))
          throw Error(
            "Enter a volume or an electrolyte. Leave the rest blank.",
          );
        save([make("drink", { ...timed(v), ...figures }, record)], done);
      }}
    >
      <Text
        label="Drink or electrolyte"
        name="title"
        value={b?.title ?? "Water"}
        required
        pattern=".*\S.*"
      />
      <Num label="Volume (ml)" name="ml" min="0.1" max="20000" value={b?.ml} />
      <LogDate value={b?.day ?? date} />
      <Text
        label="Time"
        name="time"
        type="time"
        value={b?.time ?? (date === day() ? clockNow() : "")}
      />
      <Num label="Sodium (mg)" name="sodium" max="100000" value={b?.sodium} />
      <Num
        label="Potassium (mg)"
        name="potassium"
        max="100000"
        value={b?.potassium}
      />
      <Num
        label="Magnesium (mg)"
        name="magnesium"
        max="100000"
        value={b?.magnesium}
      />
      <Long label="Note" name="note" value={b?.note} />
    </RecordForm>
  );
}

export function SupplementForm({
  record,
  date,
  busy,
  error,
  save,
  done,
  cancel,
}: FormProps<"supplement"> & { date: string }) {
  const b = record?.body;
  return (
    <RecordForm
      title={record ? "Edit supplement" : "Log supplement"}
      busy={busy}
      error={error}
      cancel={cancel}
      submit={(v) =>
        save(
          [
            make(
              "supplement",
              {
                ...timed(v),
                quantity: numberOrNull(v("quantity")),
                unit: v("unit") as Bodies["supplement"]["unit"],
              },
              record,
            ),
          ],
          done,
        )
      }
    >
      <Text
        label="Supplement"
        name="title"
        value={b?.title}
        required
        pattern=".*\S.*"
      />
      <Num
        label="Quantity"
        name="quantity"
        min="0.001"
        max="1000000"
        value={b?.quantity}
      />
      <Pick label="Unit" name="unit" value={b?.unit} options={doseUnits} />
      <LogDate value={b?.day ?? date} />
      <Text
        label="Time"
        name="time"
        type="time"
        value={b?.time ?? (date === day() ? clockNow() : "")}
      />
      <Long label="Note" name="note" value={b?.note} />
    </RecordForm>
  );
}

export function IntakeForm({
  record,
  date,
  records,
  busy,
  error,
  save,
  done,
  cancel,
}: FormProps<"intake"> & { date: string }) {
  const b = record?.body;
  const [start, setStart] = useState(date);
  // The start date decides which record is saved, so name it before saving.
  const same = children(records, "intake").find((r) => r.body.from === start);
  return (
    <RecordForm
      title="Daily targets"
      heading={false}
      busy={busy}
      error={error}
      cancel={cancel}
      submit={(v) => {
        const body = {
          from: v("from"),
          ...(Object.fromEntries(
            nutrients.map((n) => [n, numberOrNull(v(n))]),
          ) as Record<Nutrient, number | null>),
          water: numberOrNull(v("water")),
          note: v("note"),
        };
        if (body.water === null && nutrients.every((n) => body[n] === null))
          throw Error("Enter at least one target. Leave the rest blank.");
        // One set for each start date. Earlier ones stay for earlier days.
        save(
          [
            {
              kind: "intake",
              id: same?.id ?? "intake-" + body.from,
              parent: null,
              archived: false,
              body,
            },
          ],
          done,
        );
      }}
    >
      <Text
        label="From"
        name="from"
        type="date"
        max="9999-12-25"
        value={date}
        onChange={(e) => setStart(e.target.value)}
        required
      />
      {start && (
        <p role="status">
          {!same
            ? "Saving adds targets from "
            : active(same)
              ? "Saving changes the targets from "
              : "Saving replaces the archived targets from "}
          {shortDate(start)}.
        </p>
      )}
      {nutrients.map((n) => (
        <Num
          key={n}
          label={`${nutrientNames[n]} (${n === "kcal" ? "kcal" : "g"})`}
          name={n}
          max="100000"
          value={b?.[n]}
        />
      ))}
      <Num
        label="Water (ml)"
        name="water"
        min="1"
        max="20000"
        value={b?.water}
      />
      <Long label="Note" name="note" value={b?.note} />
    </RecordForm>
  );
}
