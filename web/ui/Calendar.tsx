import { useState, type ReactNode } from "react";
import {
  day,
  monday,
  shift,
  shortDate,
  weekOf,
  weekday,
} from "../shared/dates.ts";
import "./calendar.css";

// One row of a day. A phone shows only its dot in a month.
export type DayRow = {
  key: string;
  title: string;
  look: "" | "closed" | "late";
  row: ReactNode;
};

const firstOf = (date: string) => date.slice(0, 7) + "-01";
const monthText = (date: string) =>
  new Date(date).toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

// Both views turn around one day, so changing the view stays where it was.
export function useCalendar() {
  const [view, setView] = useState<"Week" | "Month">("Week");
  const [at, go] = useState(day());
  const start = view === "Week" ? monday(at) : monday(firstOf(at));
  // Whole weeks up to the last day of the month.
  const last = shift(firstOf(shift(firstOf(at), 31)), -1);
  const end = shift(view === "Week" ? start : monday(last), 6);
  return { view, setView, at, go, start, end };
}

export function Calendar({
  label,
  calendar: { view, setView, at, go, start, end },
  on,
  about,
}: {
  label: string;
  calendar: ReturnType<typeof useCalendar>;
  on: (date: string) => DayRow[];
  // A line about a day that has something.
  about?: (date: string) => string;
}) {
  const today = day();
  const month = firstOf(at);
  const turn = (by: number) => {
    if (view === "Week") return go(shift(at, 7 * by));
    // Any day of the month beside this one, and then its first.
    const next = firstOf(shift(month, by < 0 ? -1 : 31));
    go(next === firstOf(today) ? today : next);
  };
  const rows = (date: string) => {
    const all = on(date);
    const text = about?.(date);
    return all.length ? (
      <>
        {text && <small className="about">{text}</small>}
        {all.map((r) => r.row)}
      </>
    ) : (
      <p>Nothing planned</p>
    );
  };
  const days: string[] = [];
  for (let d = start; d <= end; d = shift(d, 1)) days.push(d);
  return (
    <section className="calendar" aria-label={label}>
      <div className="switcher">
        {(["Week", "Month"] as const).map((name) => (
          <button
            key={name}
            aria-pressed={view === name}
            onClick={() => setView(name)}
          >
            {name}
          </button>
        ))}
      </div>
      <div className="calendarHead">
        <h2 aria-live="polite">
          {view === "Week"
            ? shortDate(start) + " to " + shortDate(end)
            : monthText(month)}
        </h2>
        <div>
          <button
            aria-label={"Previous " + view.toLowerCase()}
            onClick={() => turn(-1)}
          >
            ‹
          </button>
          <button onClick={() => go(today)}>Today</button>
          <button
            aria-label={"Next " + view.toLowerCase()}
            onClick={() => turn(1)}
          >
            ›
          </button>
        </div>
      </div>
      {view === "Week" ? (
        <div className="weekDays">
          {days.every((date) => !on(date).length) && (
            <p className="freeWeek">Nothing planned this week.</p>
          )}
          {days.map((date) => (
            <section
              key={date}
              aria-label={weekday(date)}
              className={on(date).length ? undefined : "free"}
            >
              <h3 className={date === today ? "now" : undefined}>
                {weekday(date)} <small>{shortDate(date)}</small>
              </h3>
              {rows(date)}
            </section>
          ))}
        </div>
      ) : (
        <>
          <div className="month">
            {weekOf(start).map((date) => (
              <small key={date} aria-hidden="true">
                {weekday(date, "short")}
              </small>
            ))}
            {days.map((date) => {
              const all = on(date);
              return (
                <button
                  key={date}
                  className={
                    (firstOf(date) === month ? "" : "outside ") +
                    (date === today ? "now" : "")
                  }
                  aria-pressed={date === at}
                  aria-label={
                    shortDate(date) +
                    ", " +
                    (all.length || "nothing") +
                    " planned"
                  }
                  onClick={() => go(date)}
                >
                  {Number(date.slice(8))}
                  <span aria-hidden="true">
                    {all.slice(0, 3).map(({ key, title, look }) => (
                      <i key={key} className={look}>
                        {title}
                      </i>
                    ))}
                    {all.length > 3 && <em>+{all.length - 3}</em>}
                  </span>
                </button>
              );
            })}
          </div>
          <section aria-label="Chosen day">
            <h3>
              {weekday(at)} <small>{shortDate(at)}</small>
            </h3>
            {rows(at)}
          </section>
        </>
      )}
    </section>
  );
}
