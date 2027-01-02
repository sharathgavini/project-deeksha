import { useState } from "react";
import { endTime, minutesBetween, lengthText } from "../shared/spans.ts";
import { Field } from "./Controls.tsx";
import "./fromTo.css";

// A start and an end, of which the start and the length are kept.
export function FromTo({
  time,
  minutes,
  change,
  from = "From",
  to = "To",
  required,
  endRequired,
  name,
}: {
  time: string;
  minutes?: number;
  change: (time: string, minutes?: number) => void;
  from?: string;
  to?: string;
  required?: boolean;
  endRequired?: boolean;
  // Of the start, in a form that is read by its names.
  name?: string;
}) {
  // An end that was filled in before the start.
  const [early, setEarly] = useState("");
  return (
    <>
      <Field label={from}>
        <input
          type="time"
          name={name}
          required={required}
          value={time}
          onChange={(e) => {
            const next = e.target.value;
            change(
              next,
              minutes ??
                (next && early ? minutesBetween(next, early) : undefined),
            );
          }}
        />
      </Field>
      <Field label={to}>
        <input
          type="time"
          required={endRequired}
          value={time && minutes ? endTime(time, minutes) : early}
          onChange={(e) => {
            const end = e.target.value;
            setEarly(end);
            change(time, time && end ? minutesBetween(time, end) : undefined);
          }}
        />
      </Field>
      {!!minutes && <p className="hint">{lengthText(time, minutes)}</p>}
    </>
  );
}
