import type { Item } from "../../../src/contracts/plan.ts";
import { endTime } from "../planner/schedule.ts";

type Actions = {
  busy: boolean;
  edit: (item: Item) => void;
  toggle: (item: Item) => void;
};
function Toggle({
  item,
  busy,
  toggle,
}: Omit<Actions, "edit"> & { item: Item }) {
  return (
    <button
      className="toggle"
      aria-label={"Toggle " + item.title}
      aria-pressed={item.status === "Done"}
      aria-disabled={busy}
      onClick={() => !busy && toggle(item)}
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
        <Toggle item={item} {...actions} />
      )}
      <button
        id={"entry-" + item.id}
        className="entry"
        onClick={() => actions.edit(item)}
      >
        <span>{item.title}</span>
        <small>
          {showDate && item.date && item.date + " · "}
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
  // Due recalls come after the day's blocks, before optional ones.
  due?: Item;
}) {
  const next =
    items.find((i) => i.status === "Pending" && !i.timing?.optional) ??
    due ??
    items.find((i) => i.status === "Pending");
  return (
    <section className="next" aria-label="Next action">
      <div className="summary">
        <small>
          {next ? "Next up" : items.length ? "Day complete" : "Your agenda"}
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
            {items.length ? "Nothing pending." : "No entries for this day."}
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
