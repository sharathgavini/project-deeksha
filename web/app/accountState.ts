// How answers from the server change what is on screen. Plain functions of the
// state before, so the order in which answers arrive can be tested.
import type { Account, HomeAnswer, Revision } from "../../src/contracts/api.ts";
import type { Home, Shared } from "../../src/contracts/household.ts";
import type { Data, Item } from "../../src/contracts/plan.ts";
import type { Media } from "../../src/contracts/media.ts";
import type { Rec } from "../../src/contracts/records.ts";
import { savedOf, withShared } from "../features/household/shared.ts";
import { same } from "../shared/same.ts";

// `next` replaces what has the same key. The rest keeps its place and new ones
// go to the end.
function replaced<T>(before: T[], next: T[], key: (value: T) => string): T[] {
  const changed = new Map(next.map((value) => [key(value), value]));
  const kept = before.map((old) => {
    const value = changed.get(key(old));
    changed.delete(key(old));
    return value ?? old;
  });
  return [...kept, ...changed.values()];
}
const recordKey = (r: Rec) => r.kind + "/" + r.id;

export const withRecords = (records: Rec[], changes: Rec[]) =>
  replaced(records, changes, recordKey);
export const withItems = (items: Item[], changes: Item[]) =>
  replaced(items, changes, (i) => i.id);
export const withMedia = (account: Account, saved: Media): Account => ({
  ...account,
  media: [...account.media.filter((m) => m.id !== saved.id), saved],
});

// Only what differs is sent, so untouched rows cannot be overwritten.
export function changesIn(before: Data, next: Data): Data {
  const existing = new Set(before.items);
  return {
    items: next.items.filter((i) => !existing.has(i)),
    modes: Object.fromEntries(
      Object.entries(next.modes).filter(([d, m]) => before.modes[d] !== m),
    ),
  };
}

// Whether any entry or template of this save also changed elsewhere.
export function entriesClash(
  before: Data,
  next: Data,
  templates: Data["templates"],
  latest: Data | null,
) {
  const now = new Map(latest?.items.map((i) => [i.id, i]));
  const old = new Map(before.items.map((i) => [i.id, i]));
  return (
    changesIn(before, next).items.some(
      (i) => !same(old.get(i.id), now.get(i.id)),
    ) ||
    (
      Object.keys(templates ?? {}) as (keyof NonNullable<typeof templates>)[]
    ).some((t) => !same(before.templates?.[t], latest?.templates?.[t]))
  );
}
export const recordsClash = (before: Rec[], changes: Rec[], latest: Rec[]) =>
  changes.some((change) => {
    const find = (all: Rec[]) =>
      all.find((r) => recordKey(r) === recordKey(change));
    return !same(find(before), find(latest));
  });
// Compares with what each change was opened from, since a refresh can land
// under an open form.
export const sharedClash = (
  changes: Shared[],
  opened: Shared[] | undefined,
  before: Home | null,
  latest: Home | null,
) =>
  changes.some((change) => {
    const from =
      opened?.find((o) => o.kind === change.kind && o.id === change.id) ??
      savedOf(before, change);
    const now = savedOf(latest, change);
    return from?.archived !== now?.archived || !same(from?.body, now?.body);
  });

// An answer to a shared save. A look that finished meanwhile can be newer.
export const afterShare = (
  account: Account,
  household: number,
  changes: Shared[],
  { rev }: Revision,
): Account =>
  account.home?.id === household && account.home.rev < rev
    ? { ...account, home: { ...withShared(account.home, changes), rev } }
    : account;

// An answer to a look for changes, asked when the household stood at `asked`.
// A save or a look that finished meanwhile is newer than this answer.
export function afterLook(
  account: Account,
  asked: Pick<Home, "id" | "rev">,
  { same: unchanged, home }: HomeAnswer,
): Account {
  if (unchanged) return account;
  const older =
    account.home?.id !== asked.id ||
    account.home.rev !== asked.rev ||
    (home?.id === asked.id && home.ticks < account.home.ticks);
  return older ? account : { ...account, home: home ?? null };
}

// Reads everything again when something on screen changed while the answer was
// on its way, since joining a household or uploading a file raises no counter
// that would show which of the two is newer.
export async function readSettled(
  read: () => Promise<Account>,
  changesSoFar: () => number,
  tries = 3,
): Promise<Account> {
  const before = changesSoFar();
  const latest = await read();
  return changesSoFar() === before || tries <= 1
    ? latest
    : readSettled(read, changesSoFar, tries - 1);
}

// A full read that was asked for earlier. The account and the household count
// their changes apart, so each is taken only when it is not older than what is
// here. Without this a slow read after a failed tick could hide a newer save.
export function afterRead(now: Account | null, latest: Account): Account {
  if (!now || now.id !== latest.id) return latest;
  const sameHome = !!now.home && now.home.id === latest.home?.id;
  const homeIsOlder =
    sameHome &&
    (latest.home!.rev < now.home!.rev || latest.home!.ticks < now.home!.ticks);
  return {
    ...(latest.rev < now.rev ? now : latest),
    home: homeIsOlder ? now.home : latest.home,
  };
}

// An archived log gives its photo up for good, and the server deletes it.
export function withoutPhoto(change: Rec): Rec {
  if (change.kind !== "food" || !change.archived) return change;
  const { photo: _, ...body } = change.body;
  return { ...change, body };
}
