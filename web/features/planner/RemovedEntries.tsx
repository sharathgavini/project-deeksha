import type { Item } from "../../../src/contracts/plan.ts";
import { shortDate } from "../../shared/dates.ts";

// Removed entries with the way back. They stay until there is a rule for
// deleting them, which there is not.
export function RemovedEntries({
  items,
  busy,
  restore,
}: {
  items: Item[];
  busy: boolean;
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
          <button
            disabled={busy}
            aria-label={"Restore " + item.title}
            onClick={() => restore(item)}
          >
            Restore
          </button>
        </article>
      ))}
    </section>
  );
}
