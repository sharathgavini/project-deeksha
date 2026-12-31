import "./removed.css";
import type { Item } from "../../../src/contracts/plan.ts";
import { shortDate } from "../../shared/dates.ts";

export function RemovedEntries({
  items,
  busy,
  purge,
  restore,
}: {
  items: Item[];
  busy: boolean;
  purge: (id: string) => void;
  restore: (item: Item) => void;
}) {
  return (
    <section aria-label="Removed entries">
      <p>
        {items.length
          ? "Restoring puts an entry back on its day, with all that was in it."
          : "No removed entries."}
      </p>
      {items.map((item) => (
        <article key={item.id}>
          <span className="entry">
            <span>{item.title}</span>
            <small>
              {[
                item.date ? shortDate(item.date) : "No date",
                item.area,
                item.status,
                "Removed " + shortDate(item.removed!),
              ].join(" · ")}
            </small>
          </span>
          <div className="removedActions">
            <button
              disabled={busy}
              aria-label={"Restore " + item.title}
              onClick={() => restore(item)}
            >
              Restore
            </button>
            <button
              disabled={busy}
              aria-label={"Delete permanently " + item.title}
              onClick={() => {
                if (
                  window.confirm(
                    "Permanently delete “" +
                      item.title +
                      "”" +
                      (item.date ? " (" + shortDate(item.date) + ")" : "") +
                      "?\n\nThis also deletes its plans, exercise logs, ride targets and related planning requests. Separate rides, symptoms and reusable routines stay. This cannot be undone.",
                  )
                )
                  purge(item.id);
              }}
            >
              Delete permanently
            </button>
          </div>
        </article>
      ))}
    </section>
  );
}
