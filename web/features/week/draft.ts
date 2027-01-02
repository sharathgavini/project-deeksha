import { blockArea, fits, ridden, trainingDay } from "../agenda/purpose.ts";
import type { Data, Item, Mode, Slot } from "../../../src/contracts/plan.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import { daysBetween, monday, shift } from "../../shared/dates.ts";
import { active, children } from "../../shared/records.ts";
import { same } from "../../shared/same.ts";
import { planFrom } from "../agenda/routines.ts";
import { adjust, plainTitle, routine } from "../planner/schedule.ts";
import { endTime } from "../../shared/spans.ts";

// What a person has asked for but not confirmed. It holds only their choices,
// so it still applies after newer entries arrive from another device.
export type Draft = {
  added: Item[];
  // Blocks swapped with each other share a group and move together or not at
  // all. `was` is the block as it stood when the swap was made.
  moves: Record<
    string,
    { date: string; time: string; group: string; was: Item }
  >;
  // Blocks that take over the routine and topics of an earlier block, for as
  // long as they stay in the week being planned.
  sources: Record<string, { from: string; week: string }>;
  // Mondays of the weeks it copies from that did not come with the account.
  // What they hold has to stay here until the draft is saved.
  weeks?: string[];
};
export const empty: Draft = { added: [], moves: {}, sources: {} };

// Template blocks are named by day and slot, copies of others by day and
// original. The same block on the same day always gets the same ID.
const named = (id: string) => id.match(/^(copy-)?(\d{4}-\d\d-\d\d)-(.+)$/);
// A copy of a block that was moved in carries that block's whole ID, so its slot
// comes after the last date.
const slotOf = (id: string) =>
  id.match(/^(?:(?:copy-)?\d{4}-\d\d-\d\d-)+(.+)$/)?.[1];
const plain = (title: string) => plainTitle(title).toLowerCase();
const place = ({ date, time }: { date: string; time: string }) => ({
  date,
  time,
});

// Study and revision follow the mode of the day they are on. Other blocks, and
// ones whose length was set by hand, stay as they are.
function fit(item: Item, mode: Mode): Item {
  const key = slotOf(item.id);
  if (item.kind === "custom" && !item.timing?.normal) return item;
  if (item.kind !== "routine" && item.kind !== "custom") return item;
  const fitted = adjust(
    { ...item, id: item.date + "-" + key, kind: "routine" },
    mode,
  );
  return { ...fitted, id: item.id, kind: item.kind };
}

// Swaps where a block has changed since. They wait until the person decides,
// so that one side never moves without the other.
export function held(data: Data, draft: Draft): Item[][] {
  const now = new Map([...draft.added, ...data.items].map((i) => [i.id, i]));
  const groups = new Map<string, string[]>();
  for (const [id, { group }] of Object.entries(draft.moves))
    groups.set(group, [...(groups.get(group) ?? []), id]);
  return [...groups.values()]
    .filter((ids) => {
      const pairs = ids.map((id) => [draft.moves[id], now.get(id)] as const);
      // Already saved, for example when the reply was lost.
      if (pairs.every(([to, i]) => i?.date === to.date && i.time === to.time))
        return false;
      return pairs.some(
        ([{ was }, i]) =>
          !i ||
          (
            ["date", "time", "status", "title", "timing", "removed"] as const
          ).some((k) => !same(was[k], i[k])),
      );
    })
    .map((ids) => ids.flatMap((id) => now.get(id) ?? []));
}

// Takes back the whole swap that a block is part of.
export function unswap(draft: Draft, id: string): Draft {
  const group = draft.moves[id]?.group;
  return {
    ...draft,
    moves: Object.fromEntries(
      Object.entries(draft.moves).filter(([, m]) => m.group !== group),
    ),
  };
}

export function resolve(data: Data, draft: Draft) {
  const mode = (date: string) => data.modes[date] ?? "Normal";
  const known = new Set(data.items.map((i) => i.id));
  const waiting = new Set(held(data, draft).flatMap((g) => g.map((i) => i.id)));
  const move = (item: Item) => {
    const to = draft.moves[item.id];
    if (
      !to ||
      item.removed ||
      item.status !== "Pending" ||
      waiting.has(item.id)
    )
      return item;
    if (item.date === to.date && item.time === to.time) return item;
    const kind = item.kind === "routine" ? "custom" : item.kind;
    return fit({ ...item, ...place(to), kind }, mode(to.date));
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

// Time blocks and routines repeat. Tasks and goals belong to their own date. One
// that was removed is not copied, and its ID stays taken in its own week.
const repeats = (item: Item) =>
  !item.removed &&
  (item.kind === "routine" || item.kind === "custom" || item.kind === "block");
// Preparation belongs to one interview.
const prepared = (records: Rec[]) =>
  new Set(
    children(records, "prep")
      .filter(active)
      .map((r) => r.body.entry),
  );
// Whether a block can take the place of a copied one in this week.
const takes = (item: Item, week: string, preps: Set<string>) =>
  repeats(item) &&
  !preps.has(item.id) &&
  item.date >= week &&
  item.date <= shift(week, 6);
export function copyWeek(
  data: Data,
  records: Rec[],
  draft: Draft,
  from: string,
  to: string,
  today: string,
): Draft {
  const days = daysBetween(from, to);
  const end = shift(from, 6);
  const preps = prepared(records);
  const planned = [...data.items, ...draft.added];
  const added = [...draft.added];
  const sources = { ...draft.sources };
  for (const item of data.items) {
    if (!repeats(item) || item.date < from || item.date > end) continue;
    if (preps.has(item.id)) continue;
    const date = shift(item.date, days);
    if (date < today) continue;
    const name = named(item.id);
    // A block moved here from another week must not claim a slot of that week.
    const id =
      name && monday(name[2]) === from
        ? (name[1] ?? "") + shift(name[2], days) + "-" + name[3]
        : "copy-" + date + "-" + item.id;
    const taken = planned.find((i) => i.id === id);
    // Moved to another week, or used for something else. Its ID stays reserved.
    if (taken && !takes(taken, to, preps)) continue;
    const there =
      taken ??
      planned.find(
        (i) =>
          takes(i, to, preps) &&
          i.date === date &&
          i.time === item.time &&
          plain(i.title) === plain(item.title),
      );
    sources[there?.id ?? id] ??= { from: item.id, week: to };
    if (there) continue;
    const copy: Item = { ...item, id, date, status: "Pending", note: "" };
    if (copy.timing) {
      const { actual, focused, ...plannedTime } = copy.timing;
      copy.timing = plannedTime;
    }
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
  // Swapping a waiting block again replaces the swap it was waiting in.
  for (const group of held(data, draft))
    if (group.some((i) => i.id === a || i.id === b))
      draft = unswap(draft, group[0].id);
  const { items } = resolve(data, draft);
  const one = items.find((i) => i.id === a),
    two = items.find((i) => i.id === b);
  if (one?.status !== "Pending" || two?.status !== "Pending") return draft;
  // Either block may already be part of a longer chain of swaps.
  const joined = [draft.moves[a]?.group, draft.moves[b]?.group];
  const group = joined[0] ?? joined[1] ?? crypto.randomUUID();
  const moves = Object.fromEntries(
    Object.entries(draft.moves).map(([id, m]) => [
      id,
      joined.includes(m.group) ? { ...m, group } : m,
    ]),
  );
  for (const [item, to] of [
    [one, place(two)],
    [two, place(one)],
  ] as const) {
    const was = [...data.items, ...draft.added].find((i) => i.id === item.id)!;
    if (was.date === to.date && was.time === to.time) delete moves[item.id];
    else moves[item.id] = { ...to, group, was };
  }
  return { ...draft, moves };
}

export function leaveOut(draft: Draft, id: string): Draft {
  const { [id]: _, ...moves } = draft.moves;
  const { [id]: __, ...sources } = draft.sources;
  return {
    ...draft,
    added: draft.added.filter((i) => i.id !== id),
    moves,
    sources,
  };
}

// The routines and topics to attach with the draft. A routine is taken as it is
// now, like any new plan. Logs stay with the week they were made in.
export function attachments(data: Data, records: Rec[], draft: Draft): Rec[] {
  const items = new Map(resolve(data, draft).items.map((i) => [i.id, i]));
  const categories = new Map(
    children(records, "library").map((r) => [r.id, r.body.category]),
  );
  const plans = children(records, "plan").filter(active);
  const links = children(records, "study");
  const targets = children(records, "rideTarget").filter(active);
  const preps = prepared(records);
  const made: Rec[] = [];
  for (const [id, { from: source, week }] of Object.entries(draft.sources)) {
    const entry = items.get(id);
    // Checked again here, as the block may have changed since it was copied.
    if (entry?.status !== "Pending" || !takes(entry, week, preps)) continue;
    const plan = plans.find((p) => p.body.entry === source);
    if (plan && !plans.some((p) => p.body.entry === id)) {
      const from = children(records, "routine").find(
        (r) => r.id === plan.parent && active(r),
      );
      const original = items.get(source);
      // What was chosen counts for as long as the titles say the same.
      const day = trainingDay(entry);
      const kind =
        original && trainingDay(original) === day
          ? (plan.body.category ?? day)
          : day;
      const compatible = from
        ? fits(
            entry,
            from.body.area,
            from.body.steps.map((step) => categories.get(step.item)),
            kind,
          )
        : original &&
          fits(
            entry,
            blockArea(original),
            [plan.body.category, ...plan.body.steps.map((s) => s.category)],
            kind,
          );
      if (compatible)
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
    const target = targets.find((t) => t.body.entry === source);
    if (target && ridden(entry) && !targets.some((t) => t.body.entry === id))
      made.push({
        ...target,
        id: crypto.randomUUID(),
        body: { ...target.body, entry: id, day: entry.date },
      });
    for (const link of links)
      if (
        blockArea(entry) === "Learn" &&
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
    !held(data, draft).length &&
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
        !day.some((i) => repeats(i) && plain(i.title) === plain(slot.title)),
    )
    .map((slot) => slot.title);
  const timed = live
    .filter((i) => i.time)
    .sort((a, b) => a.time.localeCompare(b.time))
    .map((i) => ({
      title: plainTitle(i.title),
      start: minutesOf(i.time),
      end: minutesOf(i.time) + (i.timing?.minutes ?? 0),
    }));
  const clashes = timed.flatMap((a, i) =>
    timed
      .slice(i + 1)
      .filter((b) => b.start < a.end || b.start === a.start)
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
