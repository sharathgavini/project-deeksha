import { useEffect, useState } from "react";
import type { Item } from "../../src/contracts/plan.ts";
import { shift, shortDate } from "../shared/dates.ts";
import {
  period,
  ready,
  useAccountFacts,
  useHasOlder,
  useHistory,
  usePages,
  type Status,
  type Turning,
} from "../shared/history.ts";

// The text once nobody has typed for a moment.
function useSettled(text: string, wait = 250) {
  const [settled, settle] = useState(text);
  useEffect(() => {
    const timer = setTimeout(() => settle(text), wait);
    return () => clearTimeout(timer);
  }, [text, wait]);
  return settled;
}

const weeks = 8;
type EntryPages = Status &
  Turning & {
    // The days of an earlier part of Planner.
    range?: { from: string; to: string };
    shows: (item: Item) => boolean;
    // Which entries these are. Blank while there are no others.
    label: string;
  };

// Which part of a list of entries is shown, and the way to earlier ones. Planner
// goes back eight weeks at a time. The list of an area and a search go back by
// pages of the server. Without earlier entries nothing changes.
export function useEntryPages({
  view,
  search,
  local,
}: {
  // Blank while no list is on screen.
  view: string;
  search: string;
  // The entries that came with the account or were saved here.
  local: Set<string>;
}): EntryPages {
  const { from, older } = useAccountFacts();
  const hasOlder = useHasOlder();
  const kind = search
    ? "search"
    : !view || view === "Today" || view === "Progress"
      ? ""
      : view === "Planner"
        ? "planner"
        : "area";

  const [turned, turn] = useState({ kind, back: 0 });
  // Coming back to Planner starts with the latest weeks.
  if (turned.kind !== kind) turn({ kind, back: 0 });
  const back = turned.kind === kind ? turned.back : 0;
  const start = shift(from, -7 * weeks * back);
  const end = shift(start, 7 * weeks - 1);
  const past = useHistory(
    kind === "planner" && back ? period(["agenda"], start, end) : null,
  );
  const area = usePages(
    kind === "area" ? { view: "entries", area: view, from } : null,
    { older: older.areas.includes(view) },
  );
  const settled = useSettled(search);
  const searchable = !!search.trim() && search.length <= 200 && hasOlder;
  const found = usePages(
    searchable && settled === search ? { view: "entries", text: search } : null,
    { local: false },
  );

  const isHere = (item: Item) => local.has(item.id);
  const onPage = (page: typeof area.page) => {
    const ids = new Set(page?.items.map((i) => i.id));
    return (item: Item) => ids.has(item.id);
  };
  if (kind === "planner")
    return {
      ...past,
      ...(back
        ? { range: { from: start, to: end }, shows: () => true }
        : { shows: isHere }),
      earlier:
        older.entry && older.entry < start
          ? () => turn({ kind, back: back + 1 })
          : undefined,
      later: back ? () => turn({ kind, back: back - 1 }) : undefined,
      label: back
        ? shortDate(start) + " to " + shortDate(end)
        : older.entry
          ? `From ${shortDate(from)} on, and what is still pending from before`
          : "",
    };
  if (kind === "area")
    return {
      ...area,
      shows: area.shown ? onPage(area.page) : isHere,
      label: area.shown
        ? `Before ${shortDate(from)}, and what was finished without a date`
        : area.earlier
          ? `From ${shortDate(from)} on, and what is still pending from before`
          : "",
    };
  if (kind === "search")
    return {
      ...found,
      ...(searchable && settled !== search && { state: "loading" }),
      // What is here already matches too, so the first page also shows that.
      shows: found.first ? () => true : onPage(found.page),
      label: found.earlier
        ? "There are earlier matches"
        : found.later
          ? "The earliest matches"
          : "",
    };
  return { ...ready, shows: () => true, label: "" };
}
