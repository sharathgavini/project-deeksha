import { shortDate, weekday } from "../../shared/dates.ts";

// The days of the week on a phone, of which one shows below.
export const DayStrip = ({
  days,
  chosen,
  pick,
}: {
  // Fresh ones have something that is not saved yet.
  days: { date: string; count: number; fresh: boolean }[];
  chosen: string;
  pick: (date: string) => void;
}) => (
  <div className="dayStrip" role="group" aria-label="Day of the week">
    {days.map(({ date, count, fresh }) => (
      <button
        key={date}
        aria-pressed={date === chosen}
        aria-label={`${weekday(date)} ${shortDate(date)}, ${count} ${count === 1 ? "entry" : "entries"}`}
        className={count ? (fresh ? "has fresh" : "has") : undefined}
        onClick={() => pick(date)}
      >
        <small>{weekday(date).slice(0, 3)}</small>
        {Number(date.slice(8))}
      </button>
    ))}
  </div>
);
