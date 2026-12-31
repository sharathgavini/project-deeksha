import { weekdayName } from "../shared/vegDays.ts";

// Any number of weekdays. Monday is 0.
export const Weekdays = ({
  days,
  change,
  label = "Weekdays",
}: {
  days: number[];
  change: (next: number[]) => void;
  label?: string;
}) => (
  <div className="weekdays" role="group" aria-label={label}>
    {Array.from({ length: 7 }, (_, d) => {
      const on = days.includes(d);
      return (
        <button
          type="button"
          key={d}
          aria-pressed={on}
          aria-label={weekdayName(d)}
          onClick={() =>
            change(on ? days.filter((x) => x !== d) : [...days, d])
          }
        >
          {weekdayName(d).slice(0, 2)}
        </button>
      );
    })}
  </div>
);
