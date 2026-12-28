import type { Item, Mode } from "../../../src/contracts/plan.ts";
import { plural } from "../../shared/plural.ts";
import { AgendaRow } from "./Agenda.tsx";
import { minimumDay, type EntryList } from "./entryList.ts";

export function EntryRows({
  list: { visible, fixed, progress, done, total, recalls },
  today,
  nothing,
  mode,
  due,
  add,
  addWorkday,
  ...actions
}: {
  list: EntryList;
  today: boolean;
  // What an empty list says, if anything.
  nothing: string;
  mode: Mode;
  // One row for all recalls due today.
  due?: Item;
  add: () => void;
  // Set while the day has none of its usual blocks.
  addWorkday?: () => void;
  busy: boolean;
  edit: (item: Item) => void;
  toggle: (item: Item) => void;
  addToday: (item: Item) => void;
}) {
  const minimum = today && mode === "Minimum" ? minimumDay(visible) : undefined;
  return (
    <section aria-label="Agenda">
      <div className="heading">
        <div>
          <h2>{today ? "Agenda" : "Entries"}</h2>
          <small>
            {done} of {total} complete
            {minimum?.complete &&
              " · Minimum plan complete" +
                (minimum.skipped ? ` · ${minimum.skipped} skipped` : "")}
            {today &&
              total > 0 &&
              done === total &&
              due &&
              ` · ${plural(recalls, "recall")} left`}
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
      {!visible.length && nothing && <p>{nothing}</p>}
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
