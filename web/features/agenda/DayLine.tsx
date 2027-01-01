import type { Item } from "../../../src/contracts/plan.ts";
import { dayLine } from "./dayLine.ts";
import "./dayLine.css";

// The shape of the day. The agenda below has the same entries as rows to open,
// so this is one picture with one description.
export function DayLine({
  items,
  next,
  now,
}: {
  items: Item[];
  next?: Item;
  // Only on the day that is running.
  now?: string;
}) {
  const line = dayLine(items, now);
  if (!line) return null;
  const done = line.bars.filter((b) => b.item.status === "Done").length;
  return (
    <figure
      className="dayLine"
      role="img"
      aria-label={`Day timeline, ${line.bars.length} timed, ${done} done`}
    >
      <div className="dayLanes" style={{ height: line.lanes * 38 - 6 }}>
        {line.hours.map(({ hour, left }) => (
          <i key={hour} style={{ left: left + "%" }} />
        ))}
        {line.bars.map(({ item, left, width, lane }) => (
          <b
            key={item.id}
            data-title={item.title}
            data-state={item === next ? "Next" : item.status}
            style={{ left: left + "%", width: width + "%", top: lane * 38 }}
          />
        ))}
        {line.now !== undefined && (
          <em style={{ left: line.now + "%" }} data-title={now} />
        )}
      </div>
      <div className="dayHours">
        {line.hours.map(({ hour, left }) => (
          <span
            key={hour}
            style={{ left: left + "%" }}
            data-title={String(hour).padStart(2, "0")}
          />
        ))}
      </div>
    </figure>
  );
}
