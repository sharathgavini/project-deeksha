// What a page holds of an account. `account` is what the last full read gave
// and everything saved here since. `scopes` are answers to screens that asked
// for older rows. The screens get both as one. Plain functions, so the order in
// which answers arrive can be tested.
import type { Account } from "../../src/contracts/api.ts";
import {
  olderKinds,
  type HistoryRequest,
  type Older,
  type Page,
  type Ref,
  type TopicLogs,
} from "../../src/contracts/history.ts";
import type { Home, Shared } from "../../src/contracts/household.ts";
import type { Data, Item } from "../../src/contracts/plan.ts";
import { parents, type Kind, type Rec } from "../../src/contracts/records.ts";
import { monday, shift } from "../shared/dates.ts";
import {
  topicRequest,
  type EarlierWeek,
  type Scope,
} from "../shared/history.ts";
import { children } from "../shared/records.ts";
import { countLogs } from "../features/learn/schedule.ts";
import {
  afterRead,
  afterShare,
  withItems,
  withRecords,
} from "./accountState.ts";

export type Held = {
  account: Account;
  // The revision of the last full read, and of each row that was saved here
  // since or came along with one.
  readAt: number;
  saved: Record<string, number>;
  // What was saved here, the latest last. A full read asks for these again.
  kept: Ref[];
  scopes: Record<string, Scope>;
  // Whether a saved row needs others that no answer has brought.
  incomplete: boolean;
  // The latest revision that any answer was read at.
  newest: number;
  // Meals and ticks of weeks before the household's `from`, by Monday.
  weeks: Record<string, EarlierWeek>;
};
export type Rows = Pick<Page, "items" | "modes" | "records" | "seqs">;

export const opened = (account: Account): Held => ({
  account,
  readAt: account.rev,
  saved: {},
  kept: [],
  scopes: {},
  incomplete: false,
  newest: account.rev,
  weeks: {},
});
type Named = { kind: string; id: string };
export const refKey = ({ kind, id }: Named) => kind + "/" + id;
const isSame = (a: Named, b: Named) => refKey(a) === refKey(b);
const itemKey = (item: Item) => "entry/" + item.id;
const modeKey = (day: string) => "mode/" + day;
const pagesOf = (held: Pick<Held, "scopes">) =>
  Object.values(held.scopes).flatMap((s) => s.pages ?? []);

const keysOf = ({ data, records }: Account) =>
  new Set([...(data?.items ?? []).map(itemKey), ...records.map(refKey)]);

// The latest revision at which an answer held each row.
function seenAt(held: Pick<Held, "scopes">) {
  const seen = new Map<string, number>();
  for (const page of pagesOf(held))
    for (const key of [...page.items.map(itemKey), ...page.records.map(refKey)])
      seen.set(key, Math.max(seen.get(key) ?? 0, page.rev));
  return seen;
}

const inOrder = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const byPlace = (a: Item, b: Item) =>
  inOrder(a.date, b.date) || inOrder(a.time, b.time) || inOrder(a.id, b.id);

// Every row once. Each answer holds all that was saved up to its revision, so
// of two versions of a row the one with the higher revision counts, and on a
// tie the one that came with the account or was saved here.
export function merged(
  held: Pick<Held, "account" | "readAt" | "saved" | "scopes">,
): Rows {
  const { account, readAt, saved } = held;
  const items = new Map<string, Item>();
  const modes: Data["modes"] = {};
  const records = new Map<string, { record: Rec; seq: number }>();
  const revs = new Map<string, number>();
  for (const page of pagesOf(held).sort((a, b) => a.rev - b.rev)) {
    for (const item of page.items) {
      items.set(itemKey(item), item);
      revs.set(itemKey(item), page.rev);
    }
    for (const [day, mode] of Object.entries(page.modes)) {
      modes[day] = mode;
      revs.set(modeKey(day), page.rev);
    }
    page.records.forEach((record, i) => {
      records.set(refKey(record), { record, seq: page.seqs[i] });
      revs.set(refKey(record), page.rev);
    });
  }
  const wins = (key: string) => (revs.get(key) ?? -1) <= (saved[key] ?? readAt);
  for (const item of account.data?.items ?? [])
    if (wins(itemKey(item))) items.set(itemKey(item), item);
  for (const [day, mode] of Object.entries(account.data?.modes ?? {}))
    if (wins(modeKey(day))) modes[day] = mode;
  account.records.forEach((record, i) => {
    const key = refKey(record);
    // The place stays the one it has among the other rows of the account.
    records.set(key, {
      record: wins(key) ? record : records.get(key)!.record,
      seq: account.seqs[i],
    });
  });
  const placed = [...records.values()].sort((a, b) => a.seq - b.seq);
  return {
    items: [...items.values()].sort(byPlace),
    modes,
    records: placed.map((r) => r.record),
    seqs: placed.map((r) => r.seq),
  };
}

// What came with the account whatever its day, by the rule of the server.
const isCore = (item: Item, from: string) =>
  item.date >= from ||
  (!item.date && item.area === "Planner") ||
  (item.status === "Pending" &&
    (!item.date || !item.kind || item.kind === "goal"));

function olderWith(older: Older, from: string, items: Item[], records: Rec[]) {
  const present = items.filter((i) => !i.removed);
  const past = present.filter((i) => i.date && i.date < from);
  return {
    entry:
      [older.entry, ...past.map((i) => i.date)].filter(Boolean).sort()[0] ?? "",
    areas: [
      ...new Set([
        ...older.areas,
        ...present.filter((i) => !isCore(i, from)).map((i) => i.area),
      ]),
    ],
    kinds: olderKinds.filter(
      (kind) =>
        older.kinds.includes(kind) ||
        children(records, kind).some((r) => r.body.day < from),
    ),
  };
}

// The counts of a topic after logs of it were saved. With all of its logs here
// they are counted again. Otherwise only what changed is.
export function topicAfter(
  now: TopicLogs = { attempts: 0, recalls: [] },
  before: Rec<"log">[],
  changes: Rec<"log">[],
  complete: boolean,
): TopicLogs {
  if (complete) return countLogs(withRecords(before, changes) as Rec<"log">[]);
  const changed = new Set(changes.map((l) => l.id));
  const was = countLogs(before.filter((l) => changed.has(l.id)));
  return {
    attempts: now.attempts + countLogs(changes).attempts - was.attempts,
    recalls: countLogs([
      ...now.recalls.filter((l) => !changed.has(l.id)),
      ...changes,
    ]).recalls,
  };
}
export const keyOf = (request: HistoryRequest) => JSON.stringify(request);

// New rows go after everything that the server has numbered.
const firstPlace = 1e15;

// Records that never go without their parent, such as the logs of a plan.
const withParent: Partial<Record<Kind, Kind>> = {
  plan: "progress",
  meal: "food",
  application: "stage",
};
const ofInterview: Ref["kind"][] = ["round", "application", "posting"];
// What the saved rows need beside them: the plan of a log, the job of an
// interview, the routine of a block. The server sends these along as well. They
// may be here only through an answer that leaves when its screen does.
function closureOf(saved: Ref[], items: Item[], records: Rec[]) {
  const byKey = new Map(records.map((r) => [refKey(r), r]));
  const entries = new Set(items.map((i) => i.id));
  const ofEntry = new Map<string, Rec[]>();
  const ofParent = new Map<string, Rec[]>();
  const list = (map: Map<string, Rec[]>, key: string, r: Rec) => {
    const others = map.get(key);
    if (others) others.push(r);
    else map.set(key, [r]);
  };
  const entryOf = (r: Rec) => ("entry" in r.body && r.body.entry) || "";
  for (const r of records) {
    if (entryOf(r)) list(ofEntry, entryOf(r), r);
    if (r.parent) list(ofParent, r.kind + "/" + r.parent, r);
  }
  const found = new Set<string>();
  let incomplete = false;
  const waiting = [...saved];
  for (let ref = waiting.pop(); ref; ref = waiting.pop()) {
    const key = refKey(ref);
    if (found.has(key)) continue;
    found.add(key);
    if (ref.kind === "entry") {
      waiting.push(...(ofEntry.get(ref.id) ?? []));
      continue;
    }
    const record = byKey.get(key);
    // A list of entries leaves out the interview that a block prepares for.
    if (!record) incomplete ||= ofInterview.includes(ref.kind);
    if (!record) continue;
    const kind = parents[ref.kind];
    if (kind && record.parent) waiting.push({ kind, id: record.parent });
    if (entries.has(entryOf(record)))
      waiting.push({ kind: "entry", id: entryOf(record) });
    const child = withParent[ref.kind];
    if (child) waiting.push(...(ofParent.get(child + "/" + ref.id) ?? []));
  }
  return { found, incomplete };
}

// The rows that were saved and what they need. Nothing else of a scope gets
// stuck in the account, and nothing that arrived meanwhile is lost.
export function afterSave(
  held: Held,
  {
    rev,
    items = [],
    modes = {},
    templates,
    records = [],
  }: {
    rev: number;
    items?: Item[];
    modes?: Data["modes"];
    templates?: Data["templates"];
    records?: Rec[];
  },
): Held {
  const { account, readAt } = held;
  const data = account.data ?? { items: [], modes: {} };
  const all = merged(held);
  const places = new Map(all.records.map((r, i) => [refKey(r), all.seqs[i]]));
  // A read that finished first already holds this save, or something newer.
  const isRead = readAt >= rev;
  const has = keysOf(account);
  const put = (key: string) => !isRead || !has.has(key);
  const refs: Ref[] = [
    ...items.map((i) => ({ kind: "entry" as const, id: i.id })),
    ...records.map(({ kind, id }) => ({ kind, id })),
  ];
  const now = new Set(refs.map(refKey));
  const { found: needed, incomplete } = closureOf(
    refs,
    withItems(all.items, items),
    withRecords(all.records, records),
  );
  const comes = (key: string) =>
    needed.has(key) && !now.has(key) && !has.has(key);
  const newItems = [
    ...items.filter((i) => put(itemKey(i))),
    ...all.items.filter((i) => comes(itemKey(i))),
  ];
  const newRecords = [
    ...records.filter((r) => put(refKey(r))),
    ...all.records.filter((r) => comes(refKey(r))),
  ];
  // They are as old as the answer that they came with.
  const seen = seenAt(held);
  const along = [...newItems.map(itemKey), ...newRecords.map(refKey)]
    .filter((key) => !now.has(key))
    .map((key) => [key, seen.get(key) ?? readAt]);
  const together = <T extends object>(here?: T, more?: T) =>
    (isRead ? { ...more, ...here } : { ...here, ...more }) as T;
  let place = account.seqs.reduce((a, b) => Math.max(a, b), firstPlace);
  const seqs = [...account.seqs];
  for (const r of newRecords)
    if (!has.has(refKey(r))) seqs.push(places.get(refKey(r)) ?? ++place);
  const topics = { ...account.topics };
  if (!isRead)
    for (const topic of new Set(
      children(records, "log").map((log) => log.parent!),
    ))
      topics[topic] = topicAfter(
        topics[topic],
        children(all.records, "log", topic),
        children(records, "log", topic),
        !!held.scopes[keyOf(topicRequest(topic))]?.pages,
      );
  return {
    ...held,
    incomplete: held.incomplete || incomplete,
    account: {
      ...account,
      rev: Math.max(account.rev, rev),
      data: {
        items: withItems(data.items, newItems),
        modes: together(data.modes, modes),
        templates: together(data.templates, templates),
      },
      records: withRecords(account.records, newRecords),
      seqs,
      topics,
      older: olderWith(account.older, account.from, items, records),
    },
    saved: {
      ...held.saved,
      ...Object.fromEntries([
        ...along,
        ...(isRead
          ? []
          : [...now, ...Object.keys(modes).map(modeKey)].map((k) => [k, rev])),
      ]),
    },
    kept: [...held.kept.filter((r) => !now.has(refKey(r))), ...refs].slice(
      -200,
    ),
  };
}

// Weeks that a newer household no longer brings along, for example since a new
// week began. A form can be open on one, so they stay until they are read again.
function weeksLeft(before: Home | null, now: Home | null) {
  const weeks: Record<string, EarlierWeek> = {};
  if (before && before.id === now?.id)
    for (let i = 0; i < 8; i++) {
      const start = shift(before.from, 7 * i);
      if (start >= now.from) break;
      const { id, rev, ticks } = before;
      const shared = before.shared.filter(
        (s) =>
          (s.kind === "dish" && monday(s.body.day) === start) ||
          (s.kind === "tick" && s.body.week === start),
      );
      weeks[start] = { id, rev, ticks, shared };
    }
  return weeks;
}

// A full read that has arrived. What screens asked for stays until it is read
// again, so nothing that is open loses its rows.
export function afterFullRead(held: Held | null, latest: Account): Held {
  if (!held || held.account.id !== latest.id) return opened(latest);
  const account = afterRead(held.account, latest);
  return {
    ...held,
    account,
    incomplete: false,
    weeks: { ...held.weeks, ...weeksLeft(held.account.home, account.home) },
    ...(latest.rev >= held.account.rev && { readAt: latest.rev, saved: {} }),
    newest: Math.max(held.newest, latest.rev),
  };
}

// Reads the pages of one account. When something is saved between two of them,
// a row could be missing, so it starts again.
export async function readPages(
  read: (after?: string) => Promise<Account>,
  tries = 3,
  expected?: number,
): Promise<Account> {
  const pages = [await read()];
  // Startup has no displayed account yet. Pin it even across revision retries.
  const owner = expected ?? pages[0].id;
  if (pages[0].id !== owner) throw Error("Account changed. Sign in again.");
  for (let next = pages[0].next; next; next = pages.at(-1)!.next) {
    const page = await read(next);
    if (page.id !== owner) throw Error("Account changed. Sign in again.");
    pages.push(page);
    if (pages.at(-1)!.rev === pages[0].rev) continue;
    if (tries <= 1) throw Error("Try again.");
    return readPages(read, tries - 1, owner);
  }
  const data = pages.flatMap((p) => p.data ?? []);
  return {
    ...pages[0],
    next: null,
    data: data.length
      ? {
          items: data.flatMap((d) => d.items),
          modes: Object.assign({}, ...data.map((d) => d.modes)),
          templates: Object.assign({}, ...data.map((d) => d.templates)),
        }
      : null,
    records: pages.flatMap((p) => p.records),
    seqs: pages.flatMap((p) => p.seqs),
  };
}

// Whether something was saved elsewhere since this was read. A list also has to
// take in what was saved here, as its rows are the ones it names.
export function isStale({ request, pages }: Scope, held: Held) {
  const named =
    request.view === "search" ||
    request.view === "list" ||
    request.view === "entries";
  const since = named ? held.account.rev : held.readAt;
  return !!pages && pages.some((p) => p.rev < since);
}

// What a save has to say about its rows: the ones that this page does not hold,
// and the revision they were seen at. That is an earlier one while a scope that
// holds one of them still waits to be read again.
export function claimOf(held: Held, refs: Ref[]) {
  const { account, readAt, saved } = held;
  const own = keysOf(account);
  const seen = seenAt(held);
  const fresh = refs.filter((r) => !own.has(refKey(r)) && !seen.has(refKey(r)));
  const old = refs
    .map(refKey)
    .map((key) => {
      const here = own.has(key) ? (saved[key] ?? readAt) : 0;
      return Math.max(here, seen.get(key) ?? 0) || readAt;
    })
    .filter((rev) => rev < readAt);
  return {
    rev: Math.min(account.rev, ...old),
    ...(fresh.length && { fresh }),
  };
}

// The household with the earlier weeks that a screen asked for. Its own rows
// count unless the week was read later.
export function withWeeks(
  home: Home | null,
  weeks: Record<string, EarlierWeek>,
): Home | null {
  if (!home) return null;
  const key = (s: Shared) => s.kind + "/" + s.id;
  const own = new Set(home.shared.map(key));
  const all = new Map(home.shared.map((s) => [key(s), s]));
  // Of two weeks that hold the same meal, the one read later counts.
  for (const week of Object.values(weeks).toSorted((a, b) => a.rev - b.rev))
    if (week.id === home.id)
      for (const s of week.shared)
        if (!own.has(key(s)) || week.rev > home.rev) all.set(key(s), s);
  return all.size === home.shared.length && !Object.keys(weeks).length
    ? home
    : { ...home, shared: [...all.values()] };
}

// The revision that a change of these meals builds on. One of an earlier week
// may have been read before the household as a whole.
export const sharedClaim = (
  home: Home,
  weeks: Record<string, EarlierWeek>,
  changes: Pick<Shared, "kind" | "id">[],
) =>
  Math.min(
    home.rev,
    ...changes
      .filter((c) => !home.shared.some((s) => isSame(s, c)))
      .flatMap((c) => {
        const revs = Object.values(weeks)
          .filter((w) => w.id === home.id && w.shared.some((s) => isSame(s, c)))
          .map((w) => w.rev);
        return revs.length ? Math.max(...revs) : [];
      }),
  );

// Also changes the earlier weeks, since the next look for changes leaves them
// out of its answer.
export function afterSharing(
  held: Held,
  household: number,
  changes: Shared[],
  rev: number,
): Held {
  const { home } = held.account;
  const account = afterShare(held.account, household, changes, { rev });
  if (account === held.account || !home) return { ...held, account };
  const saved = new Map(
    changes.map((c) => [refKey(c), { ...c, author: home.me } as Shared]),
  );
  return {
    ...held,
    account,
    weeks: Object.fromEntries(
      Object.entries(held.weeks).map(([start, week]) => [
        start,
        week.id !== household
          ? week
          : {
              ...week,
              // It was up to date, and this is all that has changed since.
              rev: week.rev === home.rev ? rev : week.rev,
              shared: [
                ...week.shared.map((s) => saved.get(refKey(s)) ?? s),
                ...[...saved.values()].filter(
                  (s) =>
                    s.kind === "dish" &&
                    monday(s.body.day) === start &&
                    !week.shared.some((w) => isSame(w, s)),
                ),
              ],
            },
      ]),
    ),
  };
}
