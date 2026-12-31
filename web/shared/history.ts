// How a screen asks for what did not come with the account. The app provides
// the answers through a context, so no screen calls the server itself. The rows
// of an answer join the others in `records` and `items`.
import { createContext, use, useEffect, useState } from "react";
import type { Account } from "../../src/contracts/api.ts";
import type {
  HistoryRequest,
  HistoryView,
  HistoryViews,
  Lane,
  Page,
} from "../../src/contracts/history.ts";
import type { Shared } from "../../src/contracts/household.ts";
import { monday, shift } from "./dates.ts";

// The rows of one request, for as long as a screen needs them.
export type Scope = {
  request: HistoryRequest;
  // All pages of it. Null until they are here.
  pages: Page[] | null;
  failed: boolean;
};
// A week of the household, and the counters it was read at.
export type EarlierWeek = {
  id: number;
  rev: number;
  ticks: number;
  shared: Shared[];
};
export type HistorySource = Pick<
  Account,
  "rev" | "from" | "older" | "topics" | "suggested" | "home"
> & {
  scopes: Record<string, Scope>;
  weeks: Record<string, EarlierWeek>;
  // Loads the rows and keeps them until the returned function is called.
  open: (request: HistoryRequest) => () => void;
  retry: (request: HistoryRequest) => void;
  // One request at a time for the same question at the same revision.
  view: (request: HistoryRequest) => Promise<unknown>;
  week: (start: string) => Promise<void>;
  dishes: () => Promise<Shared<"dish">[]>;
};
export const HistoryContext = createContext<HistorySource | null>(null);
export const useAccountFacts = () => use(HistoryContext)!;

// Whether logs can exist that did not come with the account.
export const hasOlder = ({ entry, areas, kinds }: Account["older"]) =>
  !!entry || areas.length > 0 || kinds.includes("progress");
export const useHasOlder = () => hasOlder(useAccountFacts().older);

export type Status = {
  state: "ready" | "loading" | "failed";
  retry: () => void;
  // The rows are here, but reading them again failed.
  outdated?: boolean;
};
export const ready: Status = { state: "ready", retry() {} };
// Several as one. Retry asks again for those that failed.
export const together = (...all: Status[]): Status => ({
  state: all.some((s) => s.state === "failed")
    ? "failed"
    : all.some((s) => s.state === "loading")
      ? "loading"
      : "ready",
  outdated: all.some((s) => s.outdated),
  retry: () =>
    all
      .filter((s) => s.state === "failed" || s.outdated)
      .forEach((s) => s.retry()),
});

export const period = (lanes: Lane[], from: string, to = from) =>
  ({ view: "period", lanes, from, to }) as const;

export const studyPlanRequest = (id: string) =>
  ({ view: "studyPlan", id }) as const;
export const topicRequest = (id: string) => ({ view: "topic", id }) as const;

// Days from the first one of the account on are already here.
const missing = (request: HistoryRequest | null, from: string) =>
  !request
    ? []
    : request.view !== "period" || request.to < from
      ? [request]
      : request.from < from
        ? [{ ...request, to: shift(from, -1) }]
        : [];

export function useHistories(
  requests: (HistoryRequest | null)[],
): Status & { page?: Page } {
  const { from, scopes, open, retry } = useAccountFacts();
  const wanted = requests.flatMap((r) => missing(r, from));
  const keys = JSON.stringify(wanted.map((r) => JSON.stringify(r)));
  useEffect(() => {
    const close = (JSON.parse(keys) as string[]).map((k) =>
      open(JSON.parse(k)),
    );
    return () => close.forEach((done) => done());
  }, [keys, open]);
  const status = together(
    ...wanted.map((request): Status => {
      const scope = scopes[JSON.stringify(request)];
      return {
        state: scope?.pages ? "ready" : scope?.failed ? "failed" : "loading",
        outdated: !!scope?.pages && scope.failed,
        retry: () => retry(request),
      };
    }),
  );
  return {
    ...status,
    page: wanted[0] && scopes[JSON.stringify(wanted[0])]?.pages?.[0],
  };
}
export const useHistory = (request: HistoryRequest | null) =>
  useHistories([request]);

type Named<T> = T extends HistoryRequest ? Omit<T, "after"> : never;
export type Turning = { earlier?: () => void; later?: () => void };
// A list that goes back one page at a time. With `local` it starts with what
// came with the account, and `older` tells whether there is more.
export function usePages(
  request: Named<HistoryRequest> | null,
  { local = true, older = true } = {},
) {
  const key = JSON.stringify(request);
  const [turned, turn] = useState<{ key: string; trail: (string | null)[] }>({
    key,
    trail: [],
  });
  // Coming back to a list starts at its beginning.
  if (turned.key !== key) turn({ key, trail: [] });
  const trail = turned.key === key ? turned.trail : [];
  const shown = !!request && older && (!local || trail.length > 0);
  const after = trail.at(-1);
  const answer = useHistory(
    shown ? ({ ...request, ...(after && { after }) } as HistoryRequest) : null,
  );
  const next = shown ? answer.page?.next : null;
  const go = (to: (string | null)[]) => turn({ key, trail: to });
  return {
    ...answer,
    // Whether a page of the server is shown instead of the local rows.
    shown,
    first: !trail.length,
    earlier: shown
      ? next
        ? () => go([...trail, next])
        : undefined
      : request && older
        ? () => go([null])
        : undefined,
    later: trail.length ? () => go(trail.slice(0, -1)) : undefined,
  };
}

type Answer<V extends HistoryView> = HistoryViews[V]["response"];
// Figures that the server worked out. They are asked for again after each save,
// and the ones before stay on screen meanwhile.
export function useView<V extends HistoryView>(
  request: Extract<HistoryRequest, { view: V }> | null,
): Status & { data?: Answer<V> } {
  const { view, rev } = useAccountFacts();
  const key = request && JSON.stringify(request);
  const [attempt, again] = useState(0);
  const [answer, set] = useState<{ key: string; data?: Answer<V> }>();
  const [failed, fail] = useState("");
  const asked = [key, rev, attempt].join("@");
  useEffect(() => {
    if (!key) return;
    let current = true;
    view(JSON.parse(key)).then(
      (data) => current && set({ key, data: data as Answer<V> }),
      () => current && fail(asked),
    );
    return () => {
      current = false;
    };
  }, [key, view, asked]);
  const data = answer?.key === key ? answer?.data : undefined;
  return {
    state: !key || data ? "ready" : failed === asked ? "failed" : "loading",
    outdated: !!data && failed === asked,
    retry: () => again(attempt + 1),
    data,
  };
}

// The shared meals and ticks of the week of a day.
export function useSharedWeek(date: string): Status {
  const { home, weeks, week } = useAccountFacts();
  const start = monday(date);
  const held = weeks[start]?.id === home?.id ? weeks[start] : undefined;
  const asked =
    home &&
    start < home.from &&
    (!held || held.rev < home.rev || held.ticks < home.ticks)
      ? [start, home.id, home.rev, home.ticks].join("@")
      : "";
  const [failed, fail] = useState("");
  useEffect(() => {
    if (asked && failed !== asked) week(start).catch(() => fail(asked));
    // An answer that was asked for earlier can be older than the household.
  }, [asked, failed, week, start, held]);
  return {
    state: held || !asked ? "ready" : failed === asked ? "failed" : "loading",
    outdated: !!held && failed === asked && !!asked,
    retry: () => fail(""),
  };
}

// Every dish that was planned before, for a form that offers them again.
export function usePlannedDishes(): Status & { dishes?: Shared<"dish">[] } {
  const { dishes } = useAccountFacts();
  const [attempt, again] = useState(0);
  const [found, set] = useState<Shared<"dish">[]>();
  const [failed, fail] = useState(-1);
  useEffect(() => {
    let current = true;
    dishes().then(
      (all) => current && set(all),
      () => current && fail(attempt),
    );
    return () => {
      current = false;
    };
  }, [dishes, attempt]);
  return {
    state: found ? "ready" : failed === attempt ? "failed" : "loading",
    retry: () => again(attempt + 1),
    dishes: found,
  };
}
