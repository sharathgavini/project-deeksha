import { useEffect, useRef, useState } from "react";
import type { Account } from "../../src/contracts/api.ts";
import type { Home } from "../../src/contracts/household.ts";
import type { Data, Item } from "../../src/contracts/plan.ts";
import type { Rec } from "../../src/contracts/records.ts";
import {
  confirmTick,
  dropTick,
  withPendingTicks,
  type PendingTicks,
} from "../features/household/pendingTicks.ts";
import type { Track } from "../shared/records.ts";
import {
  afterLook,
  afterRead,
  afterShare,
  readSettled,
  changesIn,
  entriesClash,
  recordsClash,
  sharedClash,
  withItems,
  withMedia,
  withRecords,
} from "./accountState.ts";
import { savedOf } from "../features/household/meals.ts";
import { isConflict, request, RequestError, uploadMedia } from "./api.ts";

// The one owner of what the server holds: the account, its revision and the
// household. It is undefined until the first read and null when signed out.
export function useAccount() {
  const [account, set] = useState<Account | null>();
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    request("read")
      .then(set)
      .catch(() => set(null));
  }, []);

  // Counts what changed on screen, for a read that is still on its way.
  const changes = useRef(0);
  const update = (change: (now: Account) => Account) => {
    changes.current++;
    set((now) => now && change(now));
  };
  const readLatest = () =>
    readSettled(
      () => request("read"),
      () => changes.current,
    ).catch(() => null);
  const takeRead = (latest: Account) =>
    set((now) => afterRead(now ?? null, latest));

  // One request at a time. Everything saved is built on what was on screen when
  // it started, and `busy` is what keeps that true.
  async function run(
    work: () => Promise<void>,
    saving = false,
    // Whether what was being saved also changed elsewhere.
    touched: (latest: Account) => boolean = () => false,
  ) {
    if (busy) return;
    setBusy(true);
    setStatus(saving ? "Saving…" : "");
    setError("");
    try {
      await work();
      setStatus(saving ? "Saved" : "");
    } catch (problem) {
      const message = problem instanceof Error ? problem.message : "";
      setStatus("");
      const conflict = saving && isConflict(problem);
      // Take in what was saved elsewhere. Open forms keep what was typed, and
      // saving again then builds on the latest version.
      const latest = conflict && (await readLatest());
      if (latest) takeRead(latest);
      setError(
        !saving
          ? message
          : !conflict
            ? "Save failed. " + message
            : !latest
              ? "Conflict. Could not load the latest changes. Try again."
              : touched(latest)
                ? "Conflict. This was also changed elsewhere. Your version is still here, and saving again replaces the other one."
                : "Conflict. Something else changed meanwhile and is now loaded. Your version is still here. Check it and save again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return {
    account,
    busy,
    error,
    status,
    run,
    update,
    takeRead,
    readLatest,
    fail: setError,
    clearFeedback() {
      setStatus("");
      setError("");
    },
    enter: (kind: "login" | "join", fields: Record<string, string>) =>
      run(async () => {
        await request(
          kind,
          fields as { name: string; password: string; invite: string },
        );
        set(await request("read"));
      }),
    leave: () =>
      run(async () => {
        await request("logout");
        location.reload();
      }),
  };
}
export type Session = ReturnType<typeof useAccount>;

// What a signed-in person can save. Each write sends the revision it was built
// on, and the server refuses it when anything was saved since.
export function useSaving(session: Session, account: Account) {
  const { busy, error, run, update, takeRead, readLatest, fail } = session;
  const data: Data = account.data ?? { items: [], modes: {} };
  const records = account.records;

  // Grocery taps of this page that the server's state may not include yet. How
  // they combine with it is described in pendingTicks.ts.
  const [pendingTicks, changePendingTicks] = useState<PendingTicks>({});
  const tapCounter = useRef({
    client: crypto.randomUUID(),
    taps: 0,
    latestOnLine: {} as Record<string, number>,
  });
  const home: Home | null = account.home
    ? withPendingTicks(account.home, pendingTicks)
    : null;

  function saveEntries(
    items: Item[],
    after: () => void,
    modes = data.modes,
    templates?: Data["templates"],
  ) {
    const next: Data = {
      ...data,
      items,
      modes,
      templates: { ...data.templates, ...templates },
    };
    run(
      async () => {
        const saved = await request("save", {
          rev: account.rev,
          data: { ...changesIn(data, next), templates },
        });
        update((now) => ({ ...now, ...saved, data: next }));
        after();
      },
      true,
      (latest) => entriesClash(data, next, templates, latest.data),
    );
  }
  // One write for the blocks and what goes in them.
  function saveWeek(planned: Item[], changes: Rec[], after: () => void) {
    run(async () => {
      const saved = await request("save", {
        rev: account.rev,
        data: { items: planned, modes: {} },
        ...(changes.length && { changes }),
      });
      update((now) => ({
        ...now,
        ...saved,
        data: { ...data, items: withItems(data.items, planned) },
        records: [...records, ...changes],
      }));
      after();
    }, true);
  }

  const track: Track = {
    records,
    media: account.media,
    upload: async (file) => {
      const saved = await uploadMedia(file);
      update((now) => withMedia(now, saved));
      return saved;
    },
    busy,
    error,
    save: (changes, after) =>
      run(
        async () => {
          const saved = await request("track", { rev: account.rev, changes });
          update((now) => ({
            ...now,
            ...saved,
            records: withRecords(records, changes),
          }));
          after?.();
        },
        true,
        (latest) => recordsClash(records, changes, latest.records),
      ),
    home,
    share: (changes, after, opened) =>
      run(
        async () => {
          if (sharedClash(changes, opened?.current, home, home))
            throw new RequestError(409, "Conflict.");
          const saved = await request("share", {
            home: home!.id,
            rev: home!.rev,
            // The server notes who saved it.
            changes: changes.map(({ author, ...change }) => change),
          });
          update((now) => afterShare(now, home!.id, changes, saved));
          after?.();
        },
        true,
        (latest) => {
          const clash = sharedClash(
            changes,
            opened?.current,
            home,
            latest.home,
          );
          // Saving again then starts from what is there now.
          if (opened)
            opened.current = opened.current.map(
              (o) => savedOf(latest.home, o) ?? o,
            );
          return clash;
        },
      ),
    // Shown at once and never held up by another save, since a list is ticked
    // quickly and by two people.
    tick: (id, body) => {
      const { client } = tapCounter.current;
      const tapNumber = ++tapCounter.current.taps;
      const household = home!.id;
      tapCounter.current.latestOnLine[id] = tapNumber;
      changePendingTicks((pending) => ({
        ...pending,
        [id]: {
          household,
          tapNumber,
          mark: { kind: "tick", id, archived: false, body },
        },
      }));
      request("tick", { home: household, id, body, client, n: tapNumber })
        .then(({ ticks }) =>
          changePendingTicks((pending) =>
            confirmTick(pending, id, tapNumber, ticks),
          ),
        )
        .catch(async () => {
          // A later tap on the line speaks for this one.
          if (tapCounter.current.latestOnLine[id] !== tapNumber) return;
          // It may have been saved even so, which the latest state tells.
          const latest = await readLatest();
          if (latest) takeRead(latest);
          changePendingTicks((pending) => dropTick(pending, id, tapNumber));
          fail("The list did not save. Check it and tick again.");
        });
    },
    household: (action, code, after) =>
      run(async () => {
        const answer = await request("home", { action, code });
        update((now) => ({ ...now, home: answer.home ?? null }));
        after?.(answer.code ?? "");
      }),
    refresh: () => {
      if (!home || busy) return;
      const { id, rev, ticks } = home;
      request("home", { id, rev, ticks })
        .then((answer) => update((now) => afterLook(now, { id, rev }, answer)))
        .catch(() => {});
    },
    importJobs: (jobs, after) =>
      run(async () => {
        const { rev, added } = await request("import", {
          rev: account.rev,
          jobs,
        });
        update((now) => ({ ...now, rev, records: [...records, ...added] }));
        after(added.length);
      }, true),
  };
  return { data, home, track, saveEntries, saveWeek };
}
