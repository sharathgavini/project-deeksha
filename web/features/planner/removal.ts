// Taking entries out of the plan and back. Removing marks an entry and changes
// nothing else: what was planned and logged in it stays where it is.
import {
  templates as names,
  type Data,
  type Item,
} from "../../../src/contracts/plan.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import { active, children } from "../../shared/records.ts";
import { defaults, plainTitle } from "./schedule.ts";

export const isActive = (item: Item) => !item.removed;

// Blocks in which something was logged.
export function loggedIn(records: Rec[]) {
  const plans = new Map(
    children(records, "plan").map((p) => [p.id, p.body.entry]),
  );
  return new Set(
    records
      .filter(active)
      .flatMap((r) =>
        r.kind === "progress"
          ? (plans.get(r.parent!) ?? [])
          : r.kind === "ride" || r.kind === "symptom"
            ? (r.body.entry ?? [])
            : [],
      ),
  );
}

// The slot of a template that made this block, for as long as it is on its day.
const slotOf = (item: Item) =>
  item.kind === "routine" && item.id.startsWith(item.date + "-")
    ? item.id.slice(item.date.length + 1)
    : "";

// What was switched off: the slot, in these templates.
export type Stopped = { key: string; templates: Data["templates"] };

// What to save to stop a routine from one of its blocks on: this block, the
// later ones that nobody has touched, and the templates that would plan it
// again. A slot can hold another routine in another template, such as a long
// ride, so the title has to match as well. Undefined for any other entry.
export function stopRoutine(
  { items, templates }: Data,
  records: Rec[],
  item: Item,
  today: string,
): (Stopped & { items: Item[] }) | undefined {
  const key = slotOf(item);
  if (!key) return;
  const title = plainTitle(item.title);
  const logged = loggedIn(records);
  const from = item.date > today ? item.date : today;
  const planned = names.flatMap((name) => {
    const slots = templates?.[name] ?? defaults(name);
    const stopped = slots.map((s) =>
      s.enabled && s.key === key && plainTitle(s.title) === title
        ? { ...s, enabled: false }
        : s,
    );
    return stopped.some((s, i) => s !== slots[i]) ? [[name, stopped]] : [];
  });
  return {
    key,
    items: items.filter(
      (i) =>
        i.id === item.id ||
        (isActive(i) &&
          i.status === "Pending" &&
          i.date >= from &&
          slotOf(i) === key &&
          plainTitle(i.title) === title &&
          !logged.has(i.id)),
    ),
    templates: Object.fromEntries(planned) as Data["templates"],
  };
}

// Takes that back in the templates as they are now, which can have changed since.
export const startAgain = (
  now: Data["templates"],
  { key, templates }: Stopped,
): Data["templates"] =>
  Object.fromEntries(
    names
      .filter((name) => templates?.[name])
      .map((name) => [
        name,
        (now?.[name] ?? defaults(name)).map((s) =>
          s.key === key ? { ...s, enabled: true } : s,
        ),
      ]),
  );

const isTask = ({ kind }: Item) => !kind || kind === "goal";
// Tasks and goals of earlier days that are still to do, the latest first. A
// block belongs to its day, so one that was missed is not listed. They keep
// their date until the person changes it.
export const unfinished = (items: Item[], today: string) =>
  items
    .filter(
      (i) =>
        isActive(i) &&
        isTask(i) &&
        i.status === "Pending" &&
        i.date &&
        i.date < today,
    )
    .sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
// Without a day. The Inbox is a list of its own.
export const unscheduled = (items: Item[]) =>
  items.filter((i) => isActive(i) && !i.date && i.area !== "Inbox");
// The latest removal first, and of one day the latest time, as the server lists
// them.
export const removedFirst = (items: Item[]) =>
  items
    .filter((i) => i.removed)
    .sort((a, b) =>
      [b.removed, b.time, b.id]
        .join(" ")
        .localeCompare([a.removed, a.time, a.id].join(" ")),
    );
