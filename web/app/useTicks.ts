import { useEffect, useMemo, useRef, useState } from "react";
import type { Account } from "../../src/contracts/api.ts";
import type { Ref } from "../../src/contracts/history.ts";
import type { Item } from "../../src/contracts/plan.ts";
import { same } from "../shared/same.ts";
import { isConflict, request, RequestError } from "./api.ts";
import { afterSave, claimOf, merged, type Held } from "./historyState.ts";
import { isAt, isEditing, placeNow, type Place } from "./place.ts";

// What is needed of useAccount, which uses this file itself.
type Saver = {
  busy: boolean;
  store: { held: Held | null | undefined };
  change: (next: (now: Held) => Held) => void;
  takeRead: (latest: Account) => void;
  readLatest: (keep: Ref[]) => Promise<Account | null>;
  run: (
    work: () => Promise<void>,
    saving: boolean,
    touched: undefined,
    rows: Ref[],
    tick: TickSave,
  ) => Promise<boolean | undefined>;
};
// How a tick differs from another save: where it was made, and whether it begins
// a row of ticks, in which a failure stays on screen while the rest is saved.
export type TickSave = { place: Place; first: boolean };
type Tick = TickSave & {
  status: Item["status"];
  // The entry as it was saved when it was ticked.
  seen: Item;
};

// Ticks of entries show at once and are saved one after the other, in the order
// they were made. One that fails goes back.
export function useTicks(session: Saver, items: Item[]) {
  const { busy, run, store, change, takeRead, readLatest } = session;
  const [ticks, setTicks] = useState<Tick[]>([]);
  const sending = useRef<Tick>(undefined);

  async function save({ status, seen, place }: Tick) {
    const refs = [{ kind: "entry" as const, id: seen.id }];
    const wanted = { ...seen, status };
    for (let again = false; ; again = true) {
      const held = store.held!;
      const now = merged(held).items.find((i) => i.id === seen.id);
      // The answer was lost, but it was saved.
      if (again && same(now, wanted)) return;
      // A newer change of the same entry is never replaced.
      if (!same(now, seen) && !same(now, wanted))
        throw new RequestError(409, "");
      try {
        const changed = { items: [wanted], modes: {} };
        const saved = await request("save", {
          ...claimOf(held, refs),
          data: changed,
        });
        return change((h) => afterSave(h, { ...changed, ...saved }));
      } catch (problem) {
        if (again || !isConflict(problem)) throw problem;
        const latest = await readLatest(refs);
        if (!latest || (isEditing() && !isAt(place))) throw problem;
        takeRead(latest);
      }
    }
  }

  useEffect(() => {
    const [tick] = ticks;
    if (!tick || busy || sending.current) return;
    sending.current = tick;
    const { id } = tick.seen;
    void run(
      () => save(tick),
      true,
      undefined,
      [{ kind: "entry", id }],
      tick,
    ).then((saved) => {
      sending.current = undefined;
      // Something else began to save first. This is tried again after it.
      if (saved === undefined) return;
      // The next tick of the same entry was made on top of this one.
      const seen =
        saved &&
        store.held &&
        merged(store.held).items.find((i) => i.id === id);
      setTicks(([, ...rest]) =>
        rest.map((t) => (t.seen.id === id && seen ? { ...t, seen } : t)),
      );
    });
  });

  return {
    items: useMemo(() => {
      const shown = new Map(ticks.map((t) => [t.seen.id, t.status]));
      return ticks.length
        ? items.map((i) => {
            const status = shown.get(i.id);
            return status && status !== i.status ? { ...i, status } : i;
          })
        : items;
    }, [items, ticks]),
    toggle({ id, status }: Item) {
      const seen = items.find((i) => i.id === id);
      if (!seen) return;
      setTicks((all) => [
        ...all,
        {
          status: status === "Done" ? "Pending" : "Done",
          ...{ seen, place: placeNow(), first: !all.length && !busy },
        },
      ]);
    },
  };
}
