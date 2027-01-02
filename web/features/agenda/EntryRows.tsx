import { Fragment, useState } from "react";
import type { Item, Mode } from "../../../src/contracts/plan.ts";
import { shortDate, weekday } from "../../shared/dates.ts";
import { plural } from "../../shared/plural.ts";
import { AgendaRow } from "./Agenda.tsx";
import { minimumDay, type EntryList } from "./entryList.ts";

export function EntryRows({
  list: { visible, fixed, progress, done, total, recalls },
  today,
  days,
  span,
  fold,
  nothing,
  mode,
  due,
  add,
  addWorkday,
  ...actions
}: {
  list: EntryList;
  today: boolean;
  // Whether each day has a line of its own.
  days: boolean;
  // The days it goes over, if they are more than one.
  span: string;
  // Whether what is done stays away until asked for.
  fold: boolean;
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
  const [showDone, setShowDone] = useState(false);
  const minimum = today && mode === "Minimum" ? minimumDay(visible) : undefined;
  const doneRows = fold
    ? visible.filter((i) => i.status === "Done" && !fixed.has(i.id))
    : [];
  const collapseDone = visible.length >= 4 && doneRows.length >= 2 && !showDone;
  const shown = visible.filter(
    (i) => !(collapseDone && i.status === "Done" && !fixed.has(i.id)),
  );
  return (
    <section aria-label="Agenda">
      <div className="heading">
        <div>
          <h2>{today ? "Agenda" : "Entries"}</h2>
          <small>
            {span}
            {span && total > 0 && " · "}
            {total > 0 && `${done} of ${total} complete`}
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
      {shown.map((i, n) => (
        <Fragment key={i.id}>
          {days && i.date && i.date !== shown[n - 1]?.date && (
            <h3 className="dayHead">
              {weekday(i.date)} <small>{shortDate(i.date)}</small>
            </h3>
          )}
          <AgendaRow
            item={i}
            showDate={!today && !days}
            progress={progress.get(i.id)}
            fixed={fixed.has(i.id)}
            {...actions}
          />
        </Fragment>
      ))}
      {visible.length >= 4 && doneRows.length >= 2 && (
        <div className="doneToggleRow">
          <span className="doneToggleLabel">
            <span className="doneDot" aria-hidden="true">
              ✓
            </span>
            {doneRows.length} done
          </span>
          <button
            type="button"
            className="doneToggleBtn"
            aria-expanded={showDone}
            onClick={() => setShowDone((v) => !v)}
          >
            {showDone ? "Hide" : "Show"}
          </button>
        </div>
      )}
    </section>
  );
}
