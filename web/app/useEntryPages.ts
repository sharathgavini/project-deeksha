import { useEffect, useState } from "react";
import type { Item } from "../../src/contracts/plan.ts";
import { shortDate } from "../shared/dates.ts";
import {
  ready,
  useAccountFacts,
  useHasOlder,
  usePages,
  type Status,
  type Turning,
} from "../shared/history.ts";

// The text once nobody has typed for a moment.
export function useSettled(text: string, wait = 250) {
  const [settled, settle] = useState(text);
  useEffect(() => {
    const timer = setTimeout(() => settle(text), wait);
    return () => clearTimeout(timer);
  }, [text, wait]);
  return settled;
}

type EntryPages = Status &
  Turning & {
    shows: (item: Item) => boolean;
    // Which entries these are. Blank while there are no others.
    label: string;
  };

// Which part of a list of entries is shown, and the way to earlier ones. The
// list of an area, a search and the removed entries go back by pages of the
// server. Planner has its own days. Without earlier entries nothing changes.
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
    : !view || ["Today", "Planner", "Progress"].includes(view)
      ? ""
      : view === "Removed"
        ? "removed"
        : "area";

  const area = usePages(
    kind === "area" ? { view: "entries", area: view, from } : null,
    { older: older.areas.includes(view) },
  );
  const removed = usePages(
    kind === "removed" ? { view: "entries", removed: true } : null,
    { local: false },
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
  const recent = `From ${shortDate(from)} on, and what is still pending from before`;
  if (kind === "removed")
    return { ...removed, shows: onPage(removed.page), label: "" };
  if (kind === "area")
    return {
      ...area,
      shows: area.shown ? onPage(area.page) : isHere,
      label: area.shown
        ? `Before ${shortDate(from)}, and what was finished without a date`
        : area.earlier
          ? recent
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
