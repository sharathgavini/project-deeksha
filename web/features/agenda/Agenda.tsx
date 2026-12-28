import { useEffect, useState } from "react";
import type { Item } from "../../../src/contracts/plan.ts";
import { day, shortDate } from "../../shared/dates.ts";
import { endTime, needsDay } from "../planner/schedule.ts";
import { nextUp, timeNow } from "./nextUp.ts";

type Actions = {
  edit: (item: Item) => void;
  toggle: (item: Item) => void;
  // Puts an entry without a day into today.
  addToday: (item: Item) => void;
  busy: boolean;
};
function Toggle({ item, toggle }: Pick<Actions, "toggle"> & { item: Item }) {
  return (
    <button
      className="toggle"
      aria-label={"Toggle " + item.title}
      aria-pressed={item.status === "Done"}
      onClick={() => toggle(item)}
    >
      <span>{item.status === "Done" ? "✓" : ""}</span>
    </button>
  );
}
export function AgendaRow({
  item,
  showDate,
  progress,
  fixed = false,
  ...actions
}: Actions & {
  item: Item;
  showDate: boolean;
  progress?: string;
  // Interviews and due recalls are completed where they are kept.
  fixed?: boolean;
}) {
  return (
    <article>
      <time>
        {item.time || "Anytime"}
        {item.time && item.timing && !item.timing.optional && (
          <small> – {endTime(item.time, item.timing.minutes)}</small>
        )}
      </time>
      {fixed ? (
        <span className="toggle" aria-hidden="true" />
      ) : (
        <Toggle item={item} toggle={actions.toggle} />
      )}
      <button
        id={"entry-" + item.id}
        className="entry"
        onClick={() => actions.edit(item)}
      >
        <span>{item.title}</span>
        <small>
          {showDate && item.date && shortDate(item.date) + " · "}
          {item.kind === "goal"
            ? "Goal · "
            : item.kind === "block"
              ? "Block · "
              : ""}
          {item.area}
          {!fixed && " · " + item.status}
          {progress && " · " + progress}
          {!item.time && item.timing && " · " + item.timing.minutes + " min"}
        </small>
      </button>
      {!fixed && needsDay(item) && (
        <button
          className="toToday"
          aria-label={"Add to today: " + item.title}
          disabled={actions.busy}
          onClick={() => actions.addToday(item)}
        >
          Add to today
        </button>
      )}
    </article>
  );
}
export function NextAction({
  items,
  due,
  planned,
  start,
  ...actions
}: Actions & {
  items: Item[];
  // Whether a block has a routine that can be started from here.
  planned: (item: Item) => boolean;
  start: (item: Item) => void;
  due?: Item;
}) {
  // The time goes on while the page stays open.
  const [, pass] = useState(timeNow);
  useEffect(() => {
    const timer = setInterval(() => pass(timeNow()), 30000);
    return () => clearInterval(timer);
  }, []);
  const next = nextUp(items, due, day(), timeNow());
  const passed = !next && items.some((i) => i.status === "Pending");
  return (
    <section className="next" aria-label="Next action">
      <div className="summary">
        <small>
          {next
            ? "Next up"
            : items.length && !passed
              ? "Day complete"
              : "Your agenda"}
        </small>
        {next ? (
          <>
            <button
              id="next-title"
              className="nextTitle"
              onClick={() => actions.edit(next)}
            >
              {next.title}
            </button>
            <div className="area">{next.area}</div>
            {planned(next) && (
              <button className="primary" onClick={() => start(next)}>
                Start routine
              </button>
            )}
          </>
        ) : (
          <h2>
            {passed
              ? "Earlier entries are pending."
              : items.length
                ? "Nothing pending."
                : "No entries for this day."}
          </h2>
        )}
      </div>
      {next &&
        (next.time ? (
          <time dateTime={next.time}>
            {next.time.split(":")[0]}
            <span>:</span>
            {next.time.split(":")[1]}
          </time>
        ) : (
          <small>Anytime</small>
        ))}
    </section>
  );
}
