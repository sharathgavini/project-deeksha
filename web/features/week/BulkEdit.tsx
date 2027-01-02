import { useState } from "react";
import type { Item } from "../../../src/contracts/plan.ts";
import { Field } from "../../ui/Controls.tsx";
import { shortDate, shift } from "../../shared/dates.ts";

export function BulkEdit({
  items,
  busy,
  apply,
}: {
  items: Item[];
  busy: boolean;
  apply: (rows: Item[]) => void;
}) {
  const [selectedCount, setCount] = useState(0);
  const eligible = items.filter(
    (item) => !item.shared && item.status === "Pending",
  );
  if (!eligible.length) return null;
  return (
    <details className="weekFold weekBulk">
      <summary>Change several entries</summary>
      <form
        onChange={(e) =>
          setCount(new FormData(e.currentTarget).getAll("entry").length)
        }
        onSubmit={(event) => {
          event.preventDefault();
          const fields = new FormData(event.currentTarget);
          const ids = new Set(fields.getAll("entry"));
          const action = fields.get("change");
          const selected = eligible.filter((row) => ids.has(row.id));
          if (
            !selected.length ||
            !window.confirm(action + " for " + selected.length + " selected?")
          )
            return;
          apply(
            selected.map((item) => {
              if (action === "Mark done") return { ...item, status: "Done" };
              if (action === "Skip") return { ...item, status: "Skipped" };
              return {
                ...item,
                kind: item.kind === "routine" ? "custom" : item.kind,
                date: shift(
                  item.date,
                  action === "Move one day later" ? 1 : -1,
                ),
              };
            }),
          );
        }}
      >
        {eligible.map((item) => (
          <label className="check" key={item.id}>
            <input name="entry" value={item.id} type="checkbox" />
            <span>
              {item.title}
              <small>
                {shortDate(item.date)} {item.time}
              </small>
            </span>
          </label>
        ))}
        <Field label="Change">
          <select name="change">
            <option>Move one day later</option>
            <option>Move one day earlier</option>
            <option>Mark done</option>
            <option>Skip</option>
          </select>
        </Field>
        <button className="primary" disabled={busy || !selectedCount}>
          Apply to selected ({selectedCount})
        </button>
      </form>
    </details>
  );
}
