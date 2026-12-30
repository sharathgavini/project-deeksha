// Asks for older rows and decides which of them stay. It knows nothing of
// React, so that answers can be made to arrive in any order in a test.
import type { HistoryRequest, Page } from "../../src/contracts/history.ts";
import type { HomeAnswer } from "../../src/contracts/api.ts";
import type { EarlierWeek } from "../shared/history.ts";
import { isStale, keyOf, type Held } from "./historyState.ts";

// Answers that no screen shows any more are kept for a way back, up to this
// many, and up to as many weeks of the household. Search opens two scopes.
const unused = 5;
const mostWeeks = 8;
const isPaged = ({ view }: HistoryRequest) =>
  view === "period" ||
  view === "topic" ||
  view === "studyPlan" ||
  view === "career" ||
  view === "life" ||
  view === "create";

export function historyLoader({
  ask,
  askWeek,
  askDishes,
  held,
  change,
  editing,
}: {
  ask: (request: HistoryRequest) => Promise<unknown>;
  askWeek: (start: string) => Promise<HomeAnswer>;
  askDishes: () => Promise<HomeAnswer>;
  held: () => Held | null | undefined;
  change: (next: (held: Held) => Held) => void;
  // Whether a form is open. It shows what was here when it opened, so rows that
  // are here already stay as they are, and its save is refused if they changed.
  editing: () => boolean;
}) {
  const uses = new Map<string, number>();
  let rested: string[] = [];
  const loading = new Set<string>();
  const wanted = (key: string) => uses.has(key) || rested.includes(key);
  const noticed = (h: Held, rev: unknown): Held =>
    typeof rev === "number" && rev > h.newest ? { ...h, newest: rev } : h;
  const put = (
    request: HistoryRequest,
    next: { pages?: Page[]; failed: boolean },
  ) =>
    change((h) => {
      const key = keyOf(request);
      const pages = next.pages ?? h.scopes[key]?.pages ?? null;
      const latest = Math.max(0, ...(next.pages ?? []).map((p) => p.rev));
      return noticed(
        {
          ...h,
          scopes: { ...h.scopes, [key]: { request, ...next, pages } },
        },
        latest,
      );
    });

  async function load(request: HistoryRequest) {
    const key = keyOf(request);
    if (loading.has(key)) return;
    loading.add(key);
    if (held()?.scopes[key]?.failed) put(request, { failed: false });
    try {
      const pages: Page[] = [];
      let after: string | null = null;
      do {
        pages.push(
          (await ask({ ...request, ...(after && { after }) })) as Page,
        );
        after = isPaged(request) ? pages.at(-1)!.next : null;
      } while (after && wanted(key));
      // Nobody waits for it any more.
      if (wanted(key) && !(editing() && held()?.scopes[key]?.pages))
        put(request, { pages, failed: false });
    } catch {
      if (wanted(key)) put(request, { failed: true });
    } finally {
      loading.delete(key);
    }
  }
  const isOld = (key: string) => {
    const now = held();
    const scope = now?.scopes[key];
    return !!now && !!scope && isStale(scope, now);
  };

  const views = new Map<string, Promise<unknown>>();
  const weeks = new Map<string, Promise<void>>();
  return {
    open(request: HistoryRequest) {
      const key = keyOf(request);
      const first = !uses.has(key);
      uses.set(key, (uses.get(key) ?? 0) + 1);
      rested = rested.filter((k) => k !== key);
      const scope = held()?.scopes[key];
      if (first && (!scope?.pages || scope.failed || isOld(key)))
        void load(request);
      let open = true;
      return () => {
        if (!open) return;
        open = false;
        const left = uses.get(key)! - 1;
        if (left) return void uses.set(key, left);
        uses.delete(key);
        rested = [...rested, key];
        const gone = new Set(rested.slice(0, -unused));
        rested = rested.slice(-unused);
        if (gone.size)
          change((h) => ({
            ...h,
            scopes: Object.fromEntries(
              Object.entries(h.scopes).filter(([k]) => !gone.has(k)),
            ),
          }));
      };
    },
    retry: (request: HistoryRequest) => void load(request),
    // Reads again what is on screen and was changed elsewhere since. One that
    // failed waits for the person to retry.
    refresh() {
      if (editing()) return;
      for (const key of uses.keys()) {
        const scope = held()?.scopes[key];
        if (scope && !scope.failed && isOld(key)) void load(scope.request);
      }
    },
    view(request: HistoryRequest) {
      const key = keyOf(request) + held()?.account.rev;
      const asked =
        views.get(key) ??
        ask(request)
          .then((answer) => {
            change((h) => noticed(h, (answer as { rev?: number }).rev));
            return answer;
          })
          .finally(() => views.delete(key));
      views.set(key, asked);
      return asked;
    },
    dishes: () => askDishes().then((answer) => answer.dishes ?? []),
    week(start: string) {
      const asked =
        weeks.get(start) ??
        askWeek(start)
          .then(({ earlier }) => {
            if (!earlier) throw Error("No household.");
            change((h) => ({ ...h, weeks: withWeek(h.weeks, start, earlier) }));
          })
          .finally(() => weeks.delete(start));
      weeks.set(start, asked);
      return asked;
    },
  };
}
export type HistoryLoader = ReturnType<typeof historyLoader>;

// An answer that was asked for before a save counts less than what is here.
function withWeek(
  weeks: Record<string, EarlierWeek>,
  start: string,
  read: EarlierWeek,
) {
  const { [start]: now, ...rest } = weeks;
  if (now?.id === read.id && (now.rev > read.rev || now.ticks > read.ticks))
    return weeks;
  return Object.fromEntries(
    [...Object.entries(rest), [start, read] as const].slice(-mostWeeks),
  );
}
