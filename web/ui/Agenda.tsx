import type { Item } from "../plan";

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
  ...actions
}: Actions & { item: Item; showDate: boolean }) {
  return (
    <article>
      <time>{item.time || "Anytime"}</time>
      <Toggle item={item} {...actions} />
      <button
        id={"entry-" + item.id}
        className="entry"
        onClick={() => actions.edit(item)}
      >
        <span>{item.title}</span>
        <small>
          {showDate && item.date && item.date + " · "}
          {item.area} · {item.status}
        </small>
      </button>
      <button className="edit" onClick={() => actions.edit(item)}>
        Edit
      </button>
    </article>
  );
}
export function NextAction({ items, ...actions }: Actions & { items: Item[] }) {
  const next = items.find((i) => i.status === "Pending");
  return (
    <section className="next" aria-label="Next action">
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
          <div>
            {next.time || "Anytime"} · {next.area}
          </div>
        </>
      ) : (
        <h2>
          {items.length ? "Nothing pending." : "No entries for this day."}
        </h2>
      )}
    </section>
  );
}
