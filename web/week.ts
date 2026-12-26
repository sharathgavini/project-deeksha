import {
  adjust,
  endTime,
  routine,
  type Data,
  type Item,
  type Mode,
  type Slot,
} from "./plan.ts";
import { active, children, planFrom, type Rec } from "./track.ts";

export const shift = (date: string, days: number) =>
  new Date(Date.parse(date) + days * 86400000).toISOString().slice(0, 10);
export const monday = (date: string) =>
  shift(date, -((new Date(date).getUTCDay() + 6) % 7));
export const weekOf = (start: string) =>
  Array.from({ length: 7 }, (_, i) => shift(start, i));

// What a person has asked for but not confirmed. It holds only their choices,
// so it still applies after newer entries arrive from another device.
export type Draft = {
  added: Item[];
  moves: Record<string, { date: string; time: string }>;
  // Blocks that take over the routine and topics of an earlier block.
  sources: Record<string, string>;
};
export const empty: Draft = { added: [], moves: {}, sources: {} };

// Template blocks are named by day and slot, copies of others by day and
// original. The same block on the same day always gets the same ID.
const named = (id: string) => id.match(/^(copy-)?(\d{4}-\d\d-\d\d)-(.+)$/);
const plain = (title: string) =>
  title
    .replace(/ · (?:optional|\d+ min)$/, "")
    .trim()
    .toLowerCase();
const place = ({ date, time }: Item) => ({ date, time });

// Study and revision follow the mode of the day they are on. Other blocks, and
// ones whose length was set by hand, stay as they are.
function fit(item: Item, mode: Mode): Item {
  const key = named(item.id)?.[3];
  if (item.kind === "custom" && !item.timing?.normal) return item;
  if (item.kind !== "routine" && item.kind !== "custom") return item;
  const fitted = adjust(
    { ...item, id: item.date + "-" + key, kind: "routine" },
    mode,
  );
  return { ...fitted, id: item.id, kind: item.kind };
}

export function resolve(data: Data, draft: Draft) {
  const mode = (date: string) => data.modes[date] ?? "Normal";
  const known = new Set(data.items.map((i) => i.id));
  const move = (item: Item) => {
    const to = draft.moves[item.id];
    if (!to || item.status !== "Pending") return item;
    const kind = item.kind === "routine" ? "custom" : item.kind;
    return fit({ ...item, ...to, kind }, mode(to.date));
  };
  const added = draft.added
    .filter((i) => !known.has(i.id))
    .map((i) => move(fit(i, mode(i.date))));
  const changed: Item[] = [];
  const kept = data.items.map((item) => {
    const next = move(item);
    if (next !== item) changed.push(next);
    return next;
  });
  return { items: [...kept, ...added], added, changed };
}

// Time blocks and routines repeat. Tasks and goals belong to their own date.
const repeats = (item: Item) =>
  item.kind === "routine" || item.kind === "custom" || item.kind === "block";
export function copyWeek(
  data: Data,
  records: Rec[],
  draft: Draft,
  from: string,
  to: string,
  today: string,
): Draft {
  const days = (Date.parse(to) - Date.parse(from)) / 86400000;
  const end = shift(from, 6);
  // Preparation belongs to one interview.
  const prepared = new Set(
    children(records, "prep")
      .filter(active)
      .map((r) => r.body.entry),
  );
  const planned = [...data.items, ...draft.added];
  const added = [...draft.added];
  const sources = { ...draft.sources };
  for (const item of data.items) {
    if (!repeats(item) || item.date < from || item.date > end) continue;
    if (prepared.has(item.id)) continue;
    const date = shift(item.date, days);
    if (date < today) continue;
    const name = named(item.id);
    const id = name
      ? (name[1] ?? "") + shift(name[2], days) + "-" + name[3]
      : "copy-" + date + "-" + item.id;
    const there =
      planned.find((i) => i.id === id) ??
      planned.find(
        (i) =>
          i.date === date &&
          i.time === item.time &&
          plain(i.title) === plain(item.title),
      );
    sources[there?.id ?? id] ??= item.id;
    if (there) continue;
    const copy: Item = { ...item, id, date, status: "Pending", note: "" };
    added.push(copy);
    planned.push(copy);
  }
  return { ...draft, added, sources };
}

export function templateDay(
  data: Data,
  draft: Draft,
  date: string,
  slots: Slot[],
): Draft {
  const planned = [...data.items, ...draft.added];
  const added = routine(date, "Normal", planned, slots).slice(planned.length);
  return added.length ? { ...draft, added: [...draft.added, ...added] } : draft;
}

export function swap(data: Data, draft: Draft, a: string, b: string): Draft {
  const { items } = resolve(data, draft);
  const one = items.find((i) => i.id === a),
    two = items.find((i) => i.id === b);
  if (one?.status !== "Pending" || two?.status !== "Pending") return draft;
  const moves = { ...draft.moves };
  for (const [item, to] of [
    [one, place(two)],
    [two, place(one)],
  ] as const) {
    const origin = [...data.items, ...draft.added].find(
      (i) => i.id === item.id,
    )!;
    if (origin.date === to.date && origin.time === to.time)
      delete moves[item.id];
    else moves[item.id] = to;
  }
  return { ...draft, moves };
}

export function leaveOut(draft: Draft, id: string): Draft {
  const { [id]: _, ...moves } = draft.moves;
  const { [id]: __, ...sources } = draft.sources;
  return { added: draft.added.filter((i) => i.id !== id), moves, sources };
}

// The routines and topics to attach with the draft. A routine is taken as it is
// now, like any new plan. Logs stay with the week they were made in.
export function attachments(data: Data, records: Rec[], draft: Draft): Rec[] {
  const items = new Map(resolve(data, draft).items.map((i) => [i.id, i]));
  const plans = children(records, "plan").filter(active);
  const links = children(records, "study");
  const made: Rec[] = [];
  for (const [id, source] of Object.entries(draft.sources)) {
    const entry = items.get(id);
    if (entry?.status !== "Pending") continue;
    const plan = plans.find((p) => p.body.entry === source);
    if (plan && !plans.some((p) => p.body.entry === id)) {
      const from = children(records, "routine").find(
        (r) => r.id === plan.parent && active(r),
      );
      made.push(
        from
          ? planFrom(from, records, entry)
          : {
              ...plan,
              id: crypto.randomUUID(),
              body: { ...plan.body, entry: id, day: entry.date },
            },
      );
    }
    for (const link of links)
      if (
        active(link) &&
        link.body.entry === source &&
        children(records, "topic").some(
          (t) => t.id === link.parent && active(t),
        ) &&
        // One removed from this block by hand stays removed.
        !links.some((l) => l.parent === link.parent && l.body.entry === id)
      )
        made.push({ ...link, id: crypto.randomUUID(), body: { entry: id } });
  }
  return made;
}

export function unchanged(draft: Draft, data: Data, records: Rec[]) {
  const { added, changed } = resolve(data, draft);
  return (
    !added.length &&
    !changed.length &&
    !attachments(data, records, draft).length
  );
}

const minutesOf = (time: string) =>
  Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
// What to look at on one day: usual blocks that are missing, blocks at the same
// time and open stretches of two hours or more between blocks.
export function gaps(
  date: string,
  day: Item[],
  all: Item[],
  mode: Mode,
  usual: Slot[],
) {
  const live = day.filter((i) => i.status !== "Skipped");
  if (!day.length) return { missing: ["everything"], clashes: [], free: [] };
  const missing = usual
    .filter(
      (slot) =>
        slot.enabled &&
        !(mode === "Recovery" && ["3", "6"].includes(slot.key)) &&
        // A block moved to another day was moved on purpose.
        !all.some((i) => i.id === date + "-" + slot.key) &&
        !day.some((i) => plain(i.title) === plain(slot.title)),
    )
    .map((slot) => slot.title);
  const timed = live
    .filter((i) => i.time)
    .sort((a, b) => a.time.localeCompare(b.time))
    .map((i) => ({
      title: i.title.replace(/ · (?:optional|\d+ min)$/, ""),
      start: minutesOf(i.time),
      end: minutesOf(i.time) + (i.timing?.minutes ?? 0),
    }));
  const clashes = timed.flatMap((a, i) =>
    timed
      .slice(i + 1)
      .filter((b) => b.start < a.end)
      .map((b) => a.title + " and " + b.title),
  );
  const free: string[] = [];
  let end = timed[0]?.end;
  for (const next of timed.slice(1)) {
    if (next.start - end >= 120)
      free.push(endTime("00:00", end) + "–" + endTime("00:00", next.start));
    end = Math.max(end, next.end);
  }
  return { missing, clashes, free };
}
