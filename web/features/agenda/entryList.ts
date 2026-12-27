import { areas, type Item } from "../../../src/contracts/plan.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import { day, monday } from "../../shared/dates.ts";
import { appointments } from "../career/applications.ts";
import { rideProgress } from "../health/rideFigures.ts";
import { dueTopics, type Topics } from "../learn/schedule.ts";
import { stepProgress } from "./routines.ts";

export const newEntry = (view: string, date: string): Item => ({
  id: crypto.randomUUID(),
  title: "",
  note: "",
  status: "Pending",
  date: view === "Inbox" ? "" : date,
  time: "",
  area: areas.includes(view) ? view : "Planner",
});

// The entries a screen lists, in order. Today and Planner also show scheduled
// interviews, and how far each routine or ride has come.
export function entryList(
  items: Item[],
  records: Rec[],
  {
    view,
    date,
    search,
    topics,
    range,
    shows = () => true,
  }: {
    view: string;
    date: string;
    search: string;
    // The counts of all logs, when the records do not hold every one.
    topics?: Topics;
    // The days that Planner lists, or all of them.
    range?: { from: string; to: string };
    // Whether an entry is on the page of the list that is open.
    shows?: (item: Item) => boolean;
  },
) {
  const today = day();
  const within = (d: string) => !range || (d >= range.from && d <= range.to);
  const agenda = !search && (view === "Today" || view === "Planner");
  const interviews = agenda
    ? appointments(records)
        .map((a) => a.item)
        .filter((i) => (view === "Planner" ? within(i.date) : i.date === date))
    : [];
  // Completed in Career, so the list only shows them.
  const fixed = new Set(interviews.map((i) => i.id));
  const progress = new Map(agenda ? stepProgress(records) : []);
  const planned = new Set(progress.keys());
  if (agenda)
    for (const [entry, text] of rideProgress(records))
      progress.set(
        entry,
        [text, progress.get(entry)].filter(Boolean).join(" · "),
      );
  const listed = (i: Item) =>
    search
      ? (i.title + " " + i.note).toLowerCase().includes(search.toLowerCase())
      : view === "Today"
        ? i.date === date
        : view === "Progress"
          ? i.date >= monday(today) && i.date <= today
          : view === "Planner"
            ? !!i.date && within(i.date)
            : i.area === view;
  const visible = items
    .filter((i) => listed(i) && shows(i))
    .concat(interviews)
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  return {
    visible,
    fixed,
    progress,
    planned,
    done: visible.filter((i) => i.status === "Done").length,
    // Without the interviews, which are not completed here.
    total: visible.filter((i) => !fixed.has(i.id)).length,
    recalls:
      view === "Today" && !search && date === today
        ? dueTopics(records, topics).length
        : 0,
  };
}
export type EntryList = ReturnType<typeof entryList>;
