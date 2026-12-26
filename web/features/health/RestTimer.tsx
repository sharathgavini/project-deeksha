import { useEffect, useState } from "react";
import { Field } from "../../ui/Controls.tsx";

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
