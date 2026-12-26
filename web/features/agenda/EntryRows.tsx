import type { Item, Mode } from "../../../src/contracts/plan.ts";
import { plural } from "../../shared/plural.ts";
import { AgendaRow } from "./Agenda.tsx";
import type { EntryList } from "./entryList.ts";

export function EntryRows({
  list: { visible, fixed, progress, done, total, recalls },
  today,
  searching,
  mode,
  due,
  add,
  addWorkday,
  ...actions
}: {
  list: EntryList;
  today: boolean;
  searching: boolean;
  mode: Mode;
  // One row for all recalls due today.
  due?: Item;
  add: () => void;
  // Set while the day has none of its usual blocks.
  addWorkday?: () => void;
  busy: boolean;
  edit: (item: Item) => void;
  toggle: (item: Item) => void;
}) {
  return (
    <section aria-label="Agenda">
      <div className="heading">
        <div>
          <h2>{today ? "Agenda" : "Entries"}</h2>
          <small>
            {done} of {total} complete
            {today &&
              total > 0 &&
              done === total &&
              (due
                ? ` · ${plural(recalls, "recall")} left`
                : mode === "Minimum" && " · Minimum plan complete")}
          </small>
        </div>
        <button id="new-entry" onClick={add}>
          + New entry
        </button>
      </div>
      {addWorkday && (
        <button disabled={actions.busy} onClick={addWorkday}>
          + Add workday
        </button>
      )}
      {!today && !visible.length && (
        <p>
          {searching
            ? "No matching entries."
            : "Nothing here yet. Add an entry or capture an idea."}
        </p>
      )}
      {due && <AgendaRow item={due} showDate={false} fixed {...actions} />}
      {visible.map((i) => (
        <AgendaRow
          key={i.id}
          item={i}
          showDate={!today}
          progress={progress.get(i.id)}
          fixed={fixed.has(i.id)}
          {...actions}
        />
      ))}
    </section>
  );
}
