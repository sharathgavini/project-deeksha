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

export type Repeat = {
  frequency: Frequency;
  // Until one is tapped, the weekday of the entry.
  days?: number[];
  until: string;
};
export const once: Repeat = { frequency: "Once", until: "" };
const daysOf = ({ days }: Repeat, start: string) => days ?? [weekdayOf(start)];
export const datesFor = (repeat: Repeat, start: string) =>
  repeatDates(start, repeat.frequency, daysOf(repeat, start), repeat.until);

// How often an entry comes back, and until when.
export function RepeatEntry({
  start,
  repeat,
  first,
  added,
  saved,
  change,
}: {
  start: string;
  repeat: Repeat;
  // The day that the entry itself would be on.
  first: string;
  // How many entries a save would add.
  added: number;
  saved: boolean;
  change: (repeat: Repeat) => void;
}) {
  const { frequency, until } = repeat;
  const days = daysOf(repeat, start);
  const last = datesFor(repeat, start).at(-1);
  const problem = !days.length
    ? "Choose at least one day."
    : last
      ? ""
      : "None of the chosen days is before this date.";
  const text = !last
    ? problem
    : [
        first !== start
          ? saved
            ? `Moves from ${shortDate(start)} to ${shortDate(first)}.`
            : `Starts on ${shortDate(first)}.`
          : !datesFor(repeat, start).includes(start) &&
            `This one stays on ${shortDate(start)}.`,
        added
          ? `Adds ${added} more, the last on ${shortDate(last)}.`
          : first === start && "Adds no more. They are already planned.",
      ]
        .filter(Boolean)
        .join(" ");
  return (
    <>
      <Field label="Repeat">
        <select
          value={frequency}
          onChange={(e) => {
            const next = frequencies[e.target.selectedIndex];
            change({
              frequency: next,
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
              // Says why the form cannot be saved.
              ref={(el) => el?.setCustomValidity(problem)}
              type="date"
              required
              min={start}
              max={repeatDates(start, frequency, days).at(-1)}
              value={until}
              onChange={(e) => change({ ...repeat, until: e.target.value })}
            />
          </label>
          <p className="hint" role="status">
            {text}
          </p>
        </>
      )}
    </>
  );
}
