import {
  type Checks,
  day,
  orBlank,
  shape,
  long,
  oneOf,
  upTo,
  orNull,
  line,
  id,
  named,
  listOrNone,
} from "./checks.ts";

export type Move = { day: string; parent: string };
export const activities = [
  "Project",
  "Travel",
  "Household task",
  "Goal",
] as const;
export type LifeBodies = {
  asset: {
    title: string;
    tag: string;
    owner: string;
    location: string;
    serial: string;
    condition: string;
    purchase: string;
    price: string;
    warranty: string;
    retired: string;
    moves: Move[];
    files: { id: string; name: string }[];
    meter: number | null;
    unit: string;
  };
  service: {
    day: string;
    title: string;
    usage: number | null;
    at: number | null;
    next: string;
    note: string;
  };
  decision: {
    title: string;
    day: string;
    tag: string;
    options: string;
    reason: string;
    expected: string;
    actual: string;
    review: string;
    asset: string;
    milestone: string;
  };
  project: {
    title: string;
    tag: string;
    day: string;
    type: (typeof activities)[number];
    details: string;
    done: boolean;
  };
};
const date = orBlank(day),
  reading = orNull(upTo(1e9)),
  heading = { title: named, tag: line };
const moves = listOrNone(shape<Move>({ day, parent: orBlank(id) }));
export const lifeChecks: Checks<LifeBodies> = {
  asset: shape<LifeBodies["asset"]>({
    ...heading,
    owner: line,
    location: line,
    serial: line,
    condition: line,
    purchase: date,
    price: line,
    warranty: date,
    retired: date,
    moves: (v) =>
      moves(v) && v.every((x: Move, i: number) => !i || x.day >= v[i - 1].day),
    files: listOrNone(shape<{ id: string; name: string }>({ id, name: named })),
    meter: reading,
    unit: named,
  }),
  service: (v) =>
    shape<LifeBodies["service"]>({
      title: named,
      day,
      usage: reading,
      at: reading,
      next: date,
      note: long,
    })(v) &&
    (!v.next || v.next >= v.day) &&
    (v.at === null || v.usage === null || v.at > v.usage),
  decision: shape<LifeBodies["decision"]>({
    ...heading,
    day,
    options: long,
    reason: long,
    expected: long,
    actual: long,
    review: date,
    asset: orBlank(id),
    milestone: orBlank(id),
  }),
  project: shape<LifeBodies["project"]>({
    ...heading,
    day: date,
    type: oneOf(activities),
    details: long,
    done: oneOf([true, false]),
  }),
};
export const due = (
  rule: Pick<LifeBodies["service"], "next" | "at">,
  meter: number | null,
  today: string,
) =>
  (!!rule.next && rule.next <= today) ||
  (rule.at !== null && meter !== null && meter >= rule.at);

// Apply all changes of a date together. Checking only today's parents would
// allow cycles in a historical view after correcting a previous move.
export function safeMoves(assets: { id: string; moves: Move[] }[]) {
  const days = new Map<string, Map<string, string>>();
  for (const a of assets)
    for (const m of a.moves) {
      const updates = days.get(m.day) ?? new Map<string, string>();
      updates.set(a.id, m.parent);
      days.set(m.day, updates);
    }
  const parents = new Map<string, string>();
  for (const date of [...days.keys()].sort()) {
    const updates = days.get(date)!;
    for (const [child, parent] of updates) parents.set(child, parent);
    const checked = new Set<string>();
    for (const child of updates.keys()) {
      let at = child;
      const seen = new Set<string>();
      while (at && !checked.has(at)) {
        if (seen.has(at)) return false;
        seen.add(at);
        at = parents.get(at) ?? "";
      }
      for (const x of seen) checked.add(x);
    }
  }
  return true;
}
