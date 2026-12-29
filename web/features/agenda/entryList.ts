import { areas, type Item } from "../../../src/contracts/plan.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import { day, monday } from "../../shared/dates.ts";
import { active, children } from "../../shared/records.ts";
import { appointments } from "../career/applications.ts";
import { planItems } from "../create/plans.ts";
import { rideProgress } from "../health/rideFigures.ts";
import { dueTopics, type Topics } from "../learn/schedule.ts";
import { isBlock } from "./nextUp.ts";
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

// A Minimum day is complete once each of its blocks is done or skipped.
export function minimumDay(items: Item[]) {
  const blocks = items.filter(isBlock);
  return {
    complete: !!blocks.length && blocks.every((i) => i.status !== "Pending"),
    skipped: blocks.filter((i) => i.status === "Skipped").length,
  };
}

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
    until = "",
    shows = () => true,
  }: {
    view: string;
    date: string;
    search: string;
    // The counts of all logs, when the records do not hold every one.
    topics?: Topics;
    // The last day that Planner lists, from `date` on. It lists all without one.
    until?: string;
    // Whether an entry is on the page of the list that is open.
    shows?: (item: Item) => boolean;
  },
) {
  const today = day();
  const within = (d: string) => !until || (d >= date && d <= until);
  const agenda = !search && (view === "Today" || view === "Planner");
  const booked = agenda
    ? [...appointments(records).map((a) => a.item), ...planItems(records)]
    : [];
  const interviews = booked.filter((i) =>
    view === "Planner" ? within(i.date) : i.date === date,
  );
  // Completed in Career or Create, so the list only shows them.
  const fixed = new Set(interviews.map((i) => i.id));
  const progress = new Map(agenda ? stepProgress(records, true) : []);
  // Those with something to start.
  const planned = new Set(
    agenda
      ? children(records, "plan")
          .filter((p) => active(p) && p.body.steps.length)
          .map((p) => p.body.entry)
      : [],
  );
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
    .filter((i) => !i.removed && listed(i) && shows(i))
    .concat(interviews)
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  return {
    visible,
    fixed,
    // The day of the first entry after the ones that Planner lists.
    next: until
      ? items
          .concat(booked)
          .filter((i) => !i.removed && i.date > until)
          .map((i) => i.date)
          .sort()[0]
      : undefined,
    // Whether an interview is before the days that Planner lists.
    before: booked.some((i) => i.date < date),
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
