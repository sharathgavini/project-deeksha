import { useState } from "react";
import {
  day,
  monday,
  shift,
  shortDate,
  weekOf,
  weekday,
} from "../../shared/dates.ts";
import { stateText } from "./ContentDetails.tsx";
import { isOpen, isOverdue, whatOf, type Plan } from "./plans.ts";

export function PlanRow({
  row: { content, plan },
  date = false,
  open,
}: {
  row: Plan;
  date?: boolean;
  open: (row: Plan) => void;
}) {
  const late = isOverdue(plan, day());
  return (
    <button
      className={"planRow" + (isOpen(plan) ? "" : " closed")}
      aria-haspopup="dialog"
      onClick={() => open({ content, plan })}
    >
      <time dateTime={plan.body.day}>
        {date ? shortDate(plan.body.day) : plan.body.time || "Anytime"}
      </time>
      <span>
        {content.body.title}
        <small>
          {whatOf(plan)} ·{" "}
          <span className={late ? "overdue" : undefined}>
            {stateText(plan)}
          </span>
        </small>
      </span>
    </button>
  );
}

const firstOf = (date: string) => date.slice(0, 7) + "-01";
const monthText = (date: string) =>
  new Date(date).toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

// Both views turn around one day, so changing the view stays where it was.
export function Calendar({
  plans,
  open,
}: {
  plans: Plan[];
  open: (row: Plan) => void;
}) {
  const [view, setView] = useState<"Week" | "Month">("Week");
  const [at, go] = useState(day());
  const today = day();
  const on = (date: string) => plans.filter((p) => p.plan.body.day === date);
  const start = monday(at);
  const month = firstOf(at);
  const turn = (by: number) => {
    if (view === "Week") return go(shift(at, 7 * by));
    // Any day of the month beside this one, and then its first.
    const next = firstOf(shift(month, by < 0 ? -1 : 31));
    go(next === firstOf(today) ? today : next);
  };
  const rows = (date: string) =>
    on(date).map((row) => (
      <PlanRow key={row.plan.kind + row.plan.id} row={row} open={open} />
    ));
  const weeks: string[][] = [];
  for (let d = monday(month); firstOf(d) <= month; d = shift(d, 7))
    weeks.push(weekOf(d));
  return (
    <section className="calendar" aria-label="Content calendar">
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
            ? shortDate(start) + " to " + shortDate(shift(start, 6))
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
          {weekOf(start).map((date) => (
            <section key={date} aria-label={weekday(date)}>
              <h3 className={date === today ? "now" : undefined}>
                {weekday(date)} <small>{shortDate(date)}</small>
              </h3>
              {rows(date)}
              {!on(date).length && <p>Nothing planned</p>}
            </section>
          ))}
        </div>
      ) : (
        <>
          <div className="month">
            {weeks[0].map((date) => (
              <small key={date} aria-hidden="true">
                {weekday(date, "short")}
              </small>
            ))}
            {weeks.flat().map((date) => {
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
                    {all.slice(0, 3).map(({ content, plan }) => (
                      <i
                        key={plan.kind + plan.id}
                        className={
                          isOverdue(plan, today)
                            ? "late"
                            : isOpen(plan)
                              ? ""
                              : "closed"
                        }
                      >
                        {content.body.title}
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
            {!on(at).length && <p>Nothing planned</p>}
          </section>
        </>
      )}
    </section>
  );
}
