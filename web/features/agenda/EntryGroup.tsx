import { useState } from "react";
import type { Item } from "../../../src/contracts/plan.ts";
import { AgendaRow } from "./Agenda.tsx";

const step = 50;
// Entries beside the days, behind a line with their number. The rows are only
// made while it is open, and a long list a part at a time.
export function EntryGroup({
  title,
  items,
  unfold = false,
  ...actions
}: {
  title: string;
  // Starts open while it is short.
  unfold?: boolean;
  items: Item[];
  busy: boolean;
  edit: (item: Item) => void;
  toggle: (item: Item) => void;
  addToday: (item: Item) => void;
}) {
  const [open] = useState(unfold && items.length <= 5);
  const [shown, show] = useState(open ? step : 0);
  if (!items.length) return null;
  return (
    <details
      className="entryGroup"
      open={open}
      onToggle={(e) => show(e.currentTarget.open ? shown || step : 0)}
    >
      <summary>
        {title} · {items.length}
      </summary>
      {items.slice(0, shown).map((i) => (
        <AgendaRow key={i.id} item={i} showDate {...actions} />
      ))}
      {shown > 0 && items.length > shown && (
        <button onClick={() => show(shown + step)}>Show more</button>
      )}
    </details>
  );
}
