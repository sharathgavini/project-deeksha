import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { Account } from "../../src/contracts/api.ts";
import type { Ref } from "../../src/contracts/history.ts";
import type { Home, SharedChange } from "../../src/contracts/household.ts";
import type { Data, Item } from "../../src/contracts/plan.ts";
import type { Rec } from "../../src/contracts/records.ts";
import { markOff, useKeptLooks } from "../shared/saving.ts";
import {
  confirmTick,
  dropTick,
  withPendingTicks,
  type PendingTicks,
} from "../features/household/pendingTicks.ts";
import { day, monday, shift } from "../shared/dates.ts";
import { downloadExport } from "../shared/download.ts";
import type { HistorySource } from "../shared/history.ts";
import type { Track } from "../shared/records.ts";
import {
  afterLook,
  readSettled,
  changesIn,
  entriesClash,
  recordsClash,
  sharedClash,
  withMedia,
  withoutPhoto,
} from "./accountState.ts";
import { savedOf } from "../features/household/shared.ts";
import {
  current,
  isConflict,
  isSignedOut,
  request,
  RequestError,
  uploadMedia,
  uploadPhoto,
} from "./api.ts";
import { historyLoader } from "./historyLoader.ts";
import {
  afterFullRead,
  afterSave,
  afterSharing,
  claimOf,
  merged,
  opened,
  sharedClaim,
  readPages,
  refKey,
  withWeeks,
  type Held,
} from "./historyState.ts";
import { isAt, isEditing, placeNow, type Place } from "./place.ts";
import { useTicks, type TickSave } from "./useTicks.ts";

// An account starts with the eight weeks that Progress shows and all that is
// ahead or still in use.
const firstDay = () => shift(monday(day()), -49);
// A household starts with this week and the two before it.
const firstWeek = () => shift(monday(day()), -14);
const readAccount = (from = firstDay(), keep: Ref[] = []) =>
  readPages((after) =>
    request("read", {
      from,
      ...(keep.length && { keep }),
      ...(after && { after }),
    }),
  );
// An answer closes the form it was saved in, unless that is gone by now. Another
// one can be open in its place.
function closing(after?: () => void) {
  const drawer = ".drawer[open]";
  const from =
    document.querySelector(drawer + " .recordForm") ??
    document.querySelector(drawer);
  return () => (!from || from.isConnected) && after?.();
}

// What is held now, beside the state of React, as each answer has to build on
// the one before it at once.
function storeOf(show: (next: Held | null | undefined) => void) {
  const store = {
    held: undefined as Held | null | undefined,
    set(next: Held | null | undefined) {
      store.held = next;
      current.account = next?.account.id ?? 0;
      show(next);
    },
  };
  return store;
}

// The one owner of what the server holds: the account, its revision, the older
// rows that screens asked for and the household. It is undefined until the
// first read and null when signed out.
export function useAccount() {
  const [held, show] = useState<Held | null>();
  const [store] = useState(() => storeOf(show));
  const { set } = store;
  // `place` goes once the form that a failure belongs to is no longer in front.
  const [{ text: error, place: errorPlace }, setFailure] = useState<{
    text: string;
    place?: Place;
  }>({ text: "" });
  const setError = (text: string, place?: Place) =>
    setFailure({ text, place: place && isAt(place) ? place : undefined });
  useEffect(() => {
    if (!errorPlace) return;
    const look = () => isAt(errorPlace) || setFailure({ text: error });
    look();
    const observer = new MutationObserver(look);
    observer.observe(document.body, {
      ...{ childList: true, subtree: true },
      attributeFilter: ["open"],
    });
    return () => observer.disconnect();
  }, [error, errorPlace]);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  useKeptLooks(busy);

  // Whether the first read failed for another reason than being signed out.
  const [failed, setFailed] = useState(false);
  const load = useCallback(
    () =>
      readAccount().then(
        (account) => set(opened(account)),
        (problem) => {
          const signedOut = isSignedOut(problem);
          setFailed(!signedOut);
          set(signedOut ? null : undefined);
        },
      ),
    [set],
  );
  // Whether the session ended while the page was in use.
  const [expired, setExpired] = useState(false);
  useEffect(() => {
    current.expired = () => store.held && setExpired(true);
    void load();
  }, [load, store]);

  const [loader] = useState(() =>
    historyLoader({
      ask: (body) => request("history", body),
      askWeek: (from) =>
        request("home", { weeks: { from, to: shift(from, 6) } }),
      askDishes: () => request("home", { dishes: true }),
      held: () => store.held,
      change: (next) => store.held && set(next(store.held)),
      editing: isEditing,
    }),
  );

  // Counts what changed on screen, for a read that is still on its way.
  const changes = useRef(0);
  const change = (next: (now: Held) => Held) => {
    changes.current++;
    if (store.held) set(next(store.held));
  };
  const update = (next: (now: Account) => Account) =>
    change((now) => ({ ...now, account: next(now.account) }));
  // `keep` names what a refused save was about. What was saved here before may
  // lie as far back, so it is asked for too.
  const readLatest = (keep: Ref[] = []) => {
    const named = new Map(
      [...(store.held?.kept ?? []), ...keep].map((r) => [refKey(r), r]),
    );
    return readSettled(
      () =>
        readAccount(store.held?.account.from, [...named.values()].slice(-1000)),
      () => changes.current,
    ).catch(() => null);
  };
  const notice = (rev: number) => {
    const now = store.held;
    if (now && rev > now.account.rev)
      set({ ...now, newest: Math.max(now.newest, rev) });
  };
  // Another form that was opened meanwhile shows what was here before, so its
  // save has to be refused. The latest state is then taken in once it closes.
  const takeRead = (latest: Account, place?: Place) =>
    place && isEditing() && !isAt(place)
      ? notice(latest.rev)
      : set(afterFullRead(store.held ?? null, latest));

  // Asks whether anything was saved elsewhere. The account is only read again
  // when it was, below.
  const look = () =>
    request("revision")
      .then(({ rev }) => {
        // Also when another tab signed in again.
        setExpired(false);
        notice(rev);
      })
      .catch(() => {});

  // An answer about older rows can be the first to show that something was
  // saved elsewhere. The account is then read again, once for each revision. It
  // is also read again when a saved row needs others that never came.
  const tried = useRef(0);
  const reading = useRef(false);
  useEffect(() => {
    if (!held) return;
    loader.refresh();
    const { newest, account, incomplete } = held;
    const isBehind = newest > account.rev && tried.current < newest;
    if (busy || reading.current || !(isBehind || incomplete) || isEditing())
      return;
    tried.current = newest;
    reading.current = true;
    void readLatest().then((latest) => {
      reading.current = false;
      // A form that was opened meanwhile shows what was here before, so its save
      // has to be refused. This is tried again later.
      if (latest && !isEditing()) takeRead(latest);
      else tried.current = 0;
    });
  });

  // One request at a time. Everything saved is built on what was on screen when
  // it started, and `busy` is what keeps that true. The answer tells whether it
  // succeeded, and is undefined when something else was still running.
  const running = useRef(false);
  async function run(
    work: () => Promise<void>,
    saving = false,
    // Whether what was being saved also changed elsewhere.
    touched: (latest: Account) => boolean | Promise<boolean> = () => false,
    // The rows that are being saved.
    rows: Ref[] = [],
    tick?: TickSave,
  ) {
    if (busy || running.current) return;
    running.current = true;
    const place = tick?.place ?? placeNow();
    markOff();
    setBusy(true);
    setStatus(saving ? "Saving…" : "");
    if (!tick || tick.first) setError("");
    try {
      await work();
      setStatus(saving ? "Saved" : "");
      return true;
    } catch (problem) {
      const message = problem instanceof Error ? problem.message : "";
      setStatus("");
      const conflict = saving && isConflict(problem);
      // Take in what was saved elsewhere. Open forms keep what was typed, and
      // saving again then builds on the latest version.
      const latest = conflict && (await readLatest(rows));
      if (latest) takeRead(latest, place);
      const clash = !!latest && (await touched(latest));
      setError(
        problem instanceof Error &&
          (problem.name === "TimeoutError" || problem.name === "AbortError")
          ? "Timed out. Changes may have saved. Check before retrying."
          : !saving
            ? message
            : !conflict
              ? "Save failed. " + message
              : !latest
                ? "Conflict. Could not load the latest changes. Try again."
                : tick
                  ? "Conflict. Something changed elsewhere meanwhile. Check it and tick again."
                  : clash
                    ? "Conflict. This was also changed elsewhere. Your version is still here, and saving again replaces the other one."
                    : "Conflict. Something else changed meanwhile and is now loaded. Your version is still here. Check it and save again.",
        place,
      );
      return false;
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  return {
    held,
    store,
    loader,
    busy,
    error,
    // What the form in front has to show.
    formError: errorPlace ? error : "",
    status,
    run,
    change,
    update,
    notice,
    takeRead,
    readLatest,
    look,
    fail: (text: string) => setError(text),
    clearFeedback() {
      setStatus("");
      setError("");
    },
    failed,
    retry: () => {
      setFailed(false);
      void load();
    },
    expired,
    later: () => setExpired(false),
    enter: (kind: "login" | "join", fields: Record<string, string>) =>
      run(async () => {
        await request(
          kind,
          fields as { name: string; password: string; invite: string },
        );
        if (!store.held) return load();
        try {
          notice((await request("revision")).rev);
        } catch (problem) {
          if (!isSignedOut(problem)) throw problem;
          // Someone else. Nothing of the first person stays, not even to ask
          // whether to leave the page.
          flushSync(() => set(undefined));
          location.reload();
          return new Promise<void>(() => {});
        }
        setExpired(false);
      }),
    // A browser does not tell the page how a download went. A small question
    // first shows whether the server is there and still knows this person.
    exportAll: () =>
      run(async () => {
        await request("history", { view: "weeks", before: day() }).catch(() => {
          throw Error("Export failed. Check your connection or sign in again.");
        });
        if (held) downloadExport(held.account.id);
      }),
    leave: () =>
      run(async () => {
        await request("logout");
        // Without the forms, so that the browser does not ask about them again.
        flushSync(() => set(undefined));
        location.reload();
      }),
  };
}
export type Session = ReturnType<typeof useAccount>;

// What a signed-in person can save. Each write sends the revision it was built
// on, and the server refuses it when anything was saved since.
export function useSaving(session: Session, held: Held) {
  const { busy, formError, run, change, update, takeRead, readLatest, fail } =
    session;
  const { account, readAt, saved, scopes, weeks } = held;
  const rows = useMemo(
    () => merged({ account, readAt, saved, scopes }),
    [account, readAt, saved, scopes],
  );
  const { modes, records } = rows;
  const { items, toggle } = useTicks(session, rows.items);
  const templates = account.data?.templates;
  const data: Data = useMemo(
    () => ({ items, modes, templates }),
    [items, modes, templates],
  );
  const refsOf = (list: Item[], changes: Rec[] = []): Ref[] => [
    ...list.map(({ id }) => ({ kind: "entry" as const, id })),
    ...changes.map(({ kind, id }) => ({ kind, id })),
  ];

  // Grocery taps of this page that the server's state may not include yet. How
  // they combine with it is described in pendingTicks.ts.
  const [pendingTicks, changePendingTicks] = useState<PendingTicks>({});
  const tapCounter = useRef({
    client: crypto.randomUUID(),
    taps: 0,
    latestOnLine: {} as Record<string, number>,
  });
  const complete = useMemo(
    () => withWeeks(account.home, weeks),
    [account.home, weeks],
  );
  const home: Home | null = complete
    ? withPendingTicks(complete, pendingTicks, (week) =>
        week < complete.from ? (weeks[week]?.ticks ?? 0) : complete.ticks,
      )
    : null;

  function saveEntries(
    items: Item[],
    after: () => void,
    modes = data.modes,
    templates?: Data["templates"],
    // What goes in the blocks, saved together with them or not at all.
    changes: Rec[] = [],
    // Shared event changes sent immediately after the entry save succeeds.
    shareChanges: SharedChange[] = [],
  ) {
    const next: Data = {
      items,
      modes,
      templates: { ...data.templates, ...templates },
    };
    const changed = changesIn(data, next);
    const refs = refsOf(changed.items, changes);
    return run(
      async () => {
        const saved = await request("save", {
          ...claimOf(held, refs),
          data: { ...changed, templates },
          ...(changes.length && { changes }),
        });
        change((now) =>
          afterSave(now, {
            ...changed,
            templates,
            records: changes,
            ...saved,
          }),
        );
        if (shareChanges.length && account.home) {
          const savedShare = await request("share", {
            home: account.home.id,
            rev: sharedClaim(account.home, weeks, shareChanges),
            changes: shareChanges,
          });
          change((now) =>
            afterSharing(now, account.home!.id, shareChanges, savedShare.rev),
          );
        }
        after();
      },
      true,
      (latest) =>
        entriesClash(data, next, templates, latest.data) ||
        recordsClash(records, changes, latest.records),
      refs,
    );
  }
  // One write for the blocks and what goes in them.
  function saveWeek(
    planned: Item[],
    changes: Rec[],
    after: (revision: number) => void,
  ) {
    const refs = refsOf(planned, changes);
    run(
      async () => {
        const saved = await request("save", {
          ...claimOf(held, refs),
          data: { items: planned, modes: {} },
          ...(changes.length && { changes }),
        });
        change((now) =>
          afterSave(now, { items: planned, records: changes, ...saved }),
        );
        after(saved.rev);
      },
      true,
      undefined,
      refs,
    );
  }

  const track: Track = {
    records,
    media: account.media,
    upload: async (file) => {
      const saved = await uploadMedia(file);
      update((now) => withMedia(now, saved));
      return saved;
    },
    sendPhoto: uploadPhoto,
    busy,
    error: formError,
    save: (given, after) => {
      const changes = given.map(withoutPhoto);
      const refs = refsOf([], changes);
      const close = closing(after);
      return run(
        async () => {
          const saved = await request("track", {
            ...claimOf(held, refs),
            changes,
          });
          change((now) => afterSave(now, { records: changes, ...saved }));
          close();
        },
        true,
        (latest) => recordsClash(records, changes, latest.records),
        refs,
      );
    },
    home,
    share: (changes, after, opened) => {
      const close = closing(after);
      run(
        async () => {
          if (sharedClash(changes, opened?.current, home, home))
            throw new RequestError(409, "Conflict.");
          const saved = await request("share", {
            home: home!.id,
            rev: sharedClaim(account.home!, weeks, changes),
            // The server notes who saved it.
            changes: changes.map(({ author, ...change }) => change),
          });
          change((now) => afterSharing(now, home!.id, changes, saved.rev));
          close();
        },
        true,
        async (latest) => {
          // The meal can be of a week that a full read leaves out.
          const { loader, store } = session;
          await Promise.all(Object.keys(weeks).map(loader.week)).catch(
            () => {},
          );
          const now = withWeeks(latest.home, store.held?.weeks ?? {});
          const clash = sharedClash(changes, opened?.current, home, now);
          // Saving again then starts from what is there now.
          if (opened)
            opened.current = opened.current.map((o) => savedOf(now, o) ?? o);
          return clash;
        },
      );
    },
    // Shown at once and never held up by another save, since a list is ticked
    // quickly and by two people.
    tick: (id, body) => {
      const { client } = tapCounter.current;
      const tapNumber = ++tapCounter.current.taps;
      const household = home!.id;
      const place = placeNow();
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
          if (latest) takeRead(latest, place);
          changePendingTicks((pending) => dropTick(pending, id, tapNumber));
          fail("The list did not save. Check it and tick again.");
        });
    },
    household: (action, code, after) =>
      run(async () => {
        const answer = await request("home", {
          action,
          code,
          from: firstWeek(),
        });
        update((now) => ({ ...now, home: answer.home ?? null }));
        after?.(answer.code ?? "");
      }),
    refresh: () => {
      if (!home || busy) return;
      const { id, rev, ticks } = home;
      const from = [home.from, firstWeek()].sort()[0];
      request("home", { id, rev, ticks, from })
        .then((answer) => update((now) => afterLook(now, { id, rev }, answer)))
        .catch(() => {});
    },
    importJobs: (jobs, after) =>
      run(async () => {
        const { rev, added } = await request("import", {
          rev: account.rev,
          jobs,
        });
        change((now) => afterSave(now, { rev, records: added }));
        after(added.length);
      }, true),
  };
  // On coming back to the page, as when a phone is unlocked.
  useEffect(() => {
    const back = () => {
      if (document.visibilityState !== "visible") return;
      void session.look();
      if (!isEditing()) track.refresh();
    };
    addEventListener("focus", back);
    document.addEventListener("visibilitychange", back);
    return () => {
      removeEventListener("focus", back);
      document.removeEventListener("visibilitychange", back);
    };
  });

  const { loader } = session;
  const history: HistorySource = useMemo(
    () => ({ ...account, scopes, weeks, ...loader }),
    [account, scopes, weeks, loader],
  );
  return { data, home, track, toggle, saveEntries, saveWeek, history };
}
