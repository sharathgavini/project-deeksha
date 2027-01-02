import { shortDate } from "../../shared/dates.ts";
import { weekdayOf } from "../../shared/repeats.ts";
import { Field } from "../../ui/Controls.tsx";
import { Weekdays } from "../../ui/Weekdays.tsx";
import {
  frequencies,
  repeatDates,
  usualEnd,
  type Frequency,
} from "./repeatTask.ts";

export type Repeat = { frequency: Frequency; days: number[]; until: string };
export const once: Repeat = { frequency: "Once", days: [], until: "" };
// The day of the entry itself always counts.
const daysOf = ({ days }: Repeat, start: string) => [
  ...new Set([...days, weekdayOf(start)]),
];
export const datesFor = (repeat: Repeat, start: string) =>
  repeatDates(start, repeat.frequency, daysOf(repeat, start), repeat.until);

// How often an entry comes back, and until when.
export function RepeatEntry({
  start,
  repeat,
  added,
  change,
}: {
  start: string;
  repeat: Repeat;
  // How many entries a save would add.
  added: number;
  change: (repeat: Repeat) => void;
}) {
  const { frequency, until } = repeat;
  const days = daysOf(repeat, start);
  return (
    <>
      <Field label="Repeat">
        <select
          value={frequency}
          onChange={(e) => {
            const next = frequencies[e.target.selectedIndex];
            change({
              frequency: next,
              days: [],
              until: next === "Once" ? "" : usualEnd(start, next),
            });
          }}
        >
          {frequencies.map((option) => (
            <option key={option}>{option}</option>
          ))}
        </select>
      </Field>
      {frequency === "Chosen days" && (
        <Weekdays
          days={days}
          change={(next) => change({ ...repeat, days: next })}
        />
      )}
      {frequency !== "Once" && (
        <>
          <label className="until">
            Until
            <input
              type="date"
              required
              min={start}
              max={repeatDates(start, frequency, days).at(-1)}
              value={until}
              onChange={(e) => change({ ...repeat, until: e.target.value })}
            />
          </label>
          <p className="hint" role="status">
            {added
              ? `Adds ${added} more, the last on ${shortDate(datesFor(repeat, start).at(-1)!)}.`
              : "Adds no more. They are already planned."}
          </p>
        </>
      )}
    </>
  );
}
