import { toTop } from "../../ui/motion/scroll.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import { day, shift, shortDate } from "../../shared/dates.ts";
import { dayFood } from "../nutrition/intake.ts";
import { totalText } from "../nutrition/ItemFields.tsx";

export function LastWeek({
  records,
  date,
  go,
}: {
  records: Rec[];
  date: string;
  go: (date: string) => void;
}) {
  return (
    <section className="week" aria-label="Last 7 days">
      <h3>Last 7 days</h3>
      {Array.from({ length: 7 }, (_, i) => shift(day(), -i)).map((d) => {
        const { foods, eaten, water } = dayFood(records, d);
        return (
          <button
            className="card"
            key={d}
            aria-current={d === date ? "date" : undefined}
            onClick={() => {
              go(d);
              toTop();
            }}
          >
            {shortDate(d)}
            <small>{foods.length ? totalText(eaten) : "No food logged"}</small>
            <small>
              {water.value === null
                ? "No drinks logged"
                : water.value + " ml drunk"}
            </small>
          </button>
        );
      })}
    </section>
  );
}
