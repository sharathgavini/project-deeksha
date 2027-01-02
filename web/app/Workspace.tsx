import { uploadMedia } from "./api.ts";
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { areas, type Item } from "../../src/contracts/plan.ts";
import type { Shared } from "../../src/contracts/household.ts";
import { NextAction } from "../features/agenda/Agenda.tsx";
import { PlannerViews } from "../features/planner/PlannerViews.tsx";
import { EntryRows } from "../features/agenda/EntryRows.tsx";
import { entryList, newEntry } from "../features/agenda/entryList.ts";
import { onToday } from "../features/planner/schedule.ts";
import type { Opened } from "../features/agenda/opened.ts";
import { EntryGroup } from "../features/agenda/EntryGroup.tsx";
import {
  removedFirst,
  isActive,
  loggedIn,
  startAgain,
  stopRoutine,
  type Stopped,
  unfinished,
  unscheduled,
} from "../features/planner/removal.ts";
import { adjust, routine } from "../features/planner/schedule.ts";
import type { Rec } from "../../src/contracts/records.ts";
import type { Draft } from "../features/week/draft.ts";
import { daysBetween, day, monday, shift, shortDate } from "../shared/dates.ts";
import {
  HistoryContext,
  period,
  together,
  useHistories,
  useSharedWeek,
} from "../shared/history.ts";
import { plural } from "../shared/plural.ts";
import { same } from "../shared/same.ts";
import { Capture, Feedback, Field } from "../ui/Controls.tsx";
import { Skeleton } from "../ui/Skeleton.tsx";
import { Loaded, Turns } from "../ui/Loaded.tsx";
import { current, request } from "./api.ts";
import type { Held } from "./historyState.ts";
import { Shell } from "./Shell.tsx";
import { useSaving, type Session } from "./useAccount.ts";
import { useJoinCode } from "../shared/joinLink.ts";
import { useToday } from "./useToday.ts";
import { useEntryPages } from "./useEntryPages.ts";
import { WorkspaceHeader } from "./WorkspaceHeader.tsx";

// Each area loads when it is first opened.
// Fetched once the first screen stands, so that the others open at once.
const screens = {
  Progress: () => import("../features/progress/Progress.tsx"),
  Health: () => import("../features/health/Health.tsx"),
  Meals: () => import("../features/food/Meals.tsx"),
  Career: () => import("../features/career/Career.tsx"),
  Learn: () => import("../features/learn/Learn.tsx"),
  Life: () => import("../features/life/Life.tsx"),
  Create: () => import("../features/create/Create.tsx"),
  Planner: () => import("../features/planner/Planner.tsx"),
  Block: () => import("../features/agenda/BlockDetails.tsx"),
  Glance: () => import("../features/progress/Glance.tsx"),
};
const RecordResults = lazy(() => import("./RecordResults.tsx"));
const Progress = lazy(screens.Progress);
const RecoveryNudge = lazy(
  () => import("../features/health/RecoveryNudge.tsx"),
);
const Glance = lazy(() => import("../features/progress/Glance.tsx"));
const readGarmin = (end: string) => request("garmin", { end });
const readGarminCycling = (
  start: string,
  end: string,
  sport?: "cycling" | "strength",
) => request("garminCycling", sport ? { start, end, sport } : { start, end });
const readDailyNote = (from: string, to: string) =>
  request("dailyNote", { from, to }).then(({ note }) => note);
const removeDailyNote = (remove: string) => request("dailyNote", { remove });
const Health = lazy(screens.Health);
const Meals = lazy(screens.Meals);
const Career = lazy(screens.Career);
const Learn = lazy(screens.Learn);
const Life = lazy(screens.Life);
const Create = lazy(screens.Create);
const PlannedContent = lazy(() =>
  import("../features/create/Create.tsx").then((m) => ({
    default: m.PlannedContent,
  })),
);
const Planner = lazy(() =>
  import("../features/planner/Planner.tsx").then((m) => ({
    default: m.Planner,
  })),
);
const BlockEditor = lazy(() => import("../features/agenda/BlockEditor.tsx"));
const RemovedEntries = lazy(() =>
  import("../features/planner/RemovedEntries.tsx").then((m) => ({
    default: m.RemovedEntries,
  })),
);
const BlockDetails = lazy(screens.Block);
const Routines = lazy(() => import("../features/agenda/Routines.tsx"));
const FollowUps = lazy(() =>
  import("../features/career/Career.tsx").then((m) => ({
    default: m.FollowUps,
  })),
);
const ToBuy = lazy(() => import("../features/household/ToBuy.tsx"));
const TodayMeals = lazy(() => import("../features/household/TodayMeals.tsx"));
const WeekPlan = lazy(() =>
  import("../features/week/WeekPlan.tsx").then((m) => ({
    default: m.WeekPlan,
  })),
);
const ownScreens = ["Create", "Career", "Learn", "Health", "Progress", "Meals"];
const loading = <Skeleton />;
// The interview, session or post that a row stands for.
function bookedOf({ id }: Item): Opened {
  const at = id.indexOf("-");
  return { kind: id.slice(0, at), id: id.slice(at + 1) } as Opened;
}
// Takes the focus when a button goes, but never from someone who types.
const focusPage = () =>
  document.activeElement?.matches("input,textarea,select") ||
  document.querySelector("main")?.focus();

// Everything after signing in. The screens get data and actions, and ask for
// older rows through the context. None of them calls the server.
export function Workspace({ session, held }: { session: Session; held: Held }) {
  const saving = useSaving(session, held);
  return (
    <HistoryContext value={saving.history}>
      <Screens session={session} account={held.account} saving={saving} />
    </HistoryContext>
  );
}

// Decides which screen shows and what is open over it.
function Screens({
  session,
  account,
  saving,
}: {
  session: Session;
  account: Held["account"];
  saving: ReturnType<typeof useSaving>;
}) {
  const { busy, error, status, run, fail, clearFeedback } = session;
  const { data, track, toggle, saveEntries, saveWeek } = saving;
  const { items } = data;
  const { records } = track;

  const [view, setView] = useState("Today");
  // A partner's link opens the screen that asks about it.
  const invited = useJoinCode();
  // Once this screen stands still, the others are fetched, so that they open
  // at once. A browser asks for each only once.
  useEffect(() => {
    const later = setTimeout(() => {
      for (const fetchScreen of Object.values(screens))
        fetchScreen().catch(() => {});
    }, 1500);
    return () => clearTimeout(later);
  }, []);
  useEffect(() => {
    if (invited) setView("Meals");
  }, [invited]);
  const [date, pickDate] = useState(day());
  const [search, setSearch] = useState("");
  const [searchOpen, showSearch] = useState(false);
  const [entriesOpen, showEntries] = useState(false);
  const pinKey = "deeksha:pin:" + account.name;
  const [pinnedNote, setPinnedNote] = useState(() => {
    try {
      return localStorage.getItem(pinKey) ?? "";
    } catch {
      return "";
    }
  });
  const savePin = (text: string) => {
    setPinnedNote(text);
    try {
      if (text) localStorage.setItem(pinKey, text);
      else localStorage.removeItem(pinKey);
    } catch {}
  };
  const [offline, setOffline] = useState(() => !navigator.onLine);
  useEffect(() => {
    const sync = () => setOffline(!navigator.onLine);
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);
  const [opened, openDetails] = useState<Opened>();
  const [routinesOpen, showRoutines] = useState(false);
  const mode = data.modes[date] || "Normal";

  // Kept here so that a draft week survives a look at another screen. Each week
  // has its own, so confirming one never saves another.
  const [weekOpen, showWeek] = useState(false);
  const [templatesOpen, showTemplates] = useState(false);
  const [weekStart, goWeek] = useState(() => shift(monday(day()), 7));
  const [weekDay, pickWeekDay] = useState("");
  const [drafts, changeDrafts] = useState<Record<string, Draft>>({});
  const draft = drafts[weekStart];

  // An untouched view follows the calendar. A day that was picked stays.
  const now = useToday((from, to) => {
    if (date === from) pickDate(to);
    const next = shift(monday(from), 7);
    if (weekStart === next && !drafts[next] && !weekOpen)
      goWeek(shift(monday(to), 7));
  });

  const [captureOpen, showCapture] = useState(false);
  const [captured, capture] = useState("");
  // Of the next capture, also when its first save got no answer.
  const [captureId, renewCapture] = useState(() => crypto.randomUUID());
  const captureTrigger = useRef<HTMLElement | null>(null);
  function toggleCapture() {
    if (captureOpen) captureTrigger.current?.focus();
    else captureTrigger.current = document.activeElement as HTMLElement;
    showCapture(!captureOpen);
  }

  // The editor takes the place of the list, so closing it gives the focus back
  // to the row it came from.
  const [edited, edit] = useState<Item>();
  const opener = useRef<string | null>(null);
  const editing = !!edited;
  useEffect(() => {
    if (editing) return;
    if (opener.current)
      (
        document.getElementById(opener.current) ??
        document.querySelector("main")
      )?.focus();
    opener.current = null;
  }, [editing]);
  function openEditor(item: Item) {
    opener.current = document.activeElement?.id || "entry-" + item.id;
    showTemplates(false);
    edit(item);
  }

  const closeEditor = () => edit(undefined);
  // An answer can arrive after another form was opened, which has to stay.
  const closeEditorOf = (ids: Set<string>) =>
    edit((now) => (now && ids.has(now.id) ? undefined : now));
  const putAll = (list: Item[], changes?: Rec[], after?: () => void) => {
    const ids = new Map(list.map((i) => [i.id, i]));
    const known = new Set(items.map((i) => i.id));
    const syncShared = saving.home
      ? list
          .filter((i) => i.shared || items.find((x) => x.id === i.id)?.shared)
          .map((i) => ({
            kind: "event" as const,
            id: i.id,
            archived: !i.shared || Boolean(i.removed),
            body: {
              day: i.date,
              time: i.time,
              minutes: i.timing?.minutes ?? null,
              title: i.title,
              area: i.area,
              note: i.note,
            },
          }))
      : [];
    return saveEntries(
      [
        ...items.map((x) => ids.get(x.id) ?? x),
        ...list.filter((i) => !known.has(i.id)),
      ],
      () => {
        closeEditorOf(new Set(ids.keys()));
        after?.();
      },
      undefined,
      undefined,
      changes,
      syncShared,
    );
  };
  const put = (item: Item, changes?: Rec[], after?: () => void) =>
    putAll([item], changes, after);

  // Removed entries stay in `items`, because they keep their IDs and what was
  // logged in them. Lists only see the others.
  const active = useMemo(() => {
    const own = items.filter(isActive);
    const ownIds = new Set(items.map((i) => i.id));
    const shared = (saving.home?.shared ?? [])
      .filter(
        (s): s is Shared<"event"> =>
          s.kind === "event" && !s.archived && !ownIds.has(s.id),
      )
      .map((s): Item => ({
        id: s.id,
        title: s.body.title,
        area: s.body.area,
        date: s.body.day,
        time: s.body.time,
        status: "Pending",
        note: s.body.note,
        shared: true,
        ...(s.body.minutes !== null
          ? { timing: { minutes: s.body.minutes } }
          : {}),
      }));
    return [...own, ...shared];
  }, [items, saving.home]);
  const [undo, setUndo] = useState<{
    text: string;
    ids: Set<string>;
    stopped?: Stopped;
    // As it was before it came to today.
    before?: Item;
  }>();
  // Only once the drawer is gone, as nothing behind an open one takes the focus.
  useEffect(() => {
    if (undo) focusPage();
  }, [undo]);
  function takeOut(list: Item[], stopped?: Stopped) {
    const ids = new Set(list.map((i) => i.id));
    const logged = loggedIn(records);
    const kept = list.some((i) => logged.has(i.id));
    const unshare = saving.home
      ? list
          .filter((i) => i.shared)
          .map((i) => ({
            kind: "event" as const,
            id: i.id,
            archived: true,
            body: {
              day: i.date,
              time: i.time,
              minutes: i.timing?.minutes ?? null,
              title: i.title,
              area: i.area,
              note: i.note,
            },
          }))
      : [];
    saveEntries(
      items.map((i) => (ids.has(i.id) ? { ...i, removed: day() } : i)),
      () => {
        openDetails((now) =>
          now?.kind === "block" && ids.has(now.id) ? undefined : now,
        );
        closeEditorOf(ids);
        setUndo({
          text:
            (list.length > 1 ? list.length + " entries" : list[0].title) +
            " removed." +
            (kept ? " What was logged stays." : ""),
          ids,
          stopped,
        });
      },
      data.modes,
      stopped?.templates,
      [],
      unshare,
    );
  }
  const bringBack = (ids: Set<string>, stopped?: Stopped) =>
    saveEntries(
      items.map((i) => {
        if (!ids.has(i.id)) return i;
        const { removed: _, ...rest } = i;
        return rest;
      }),
      () => {
        setUndo(undefined);
        // Its button goes away with it.
        focusPage();
      },
      data.modes,
      stopped && startAgain(data.templates, stopped),
    );

  // From wherever an entry is shown, also one that is new.
  function addToday(before: Item, after?: () => void, changes?: Rec[]) {
    const next = onToday(before);
    const { id, title } = next;
    saveEntries(
      [...items.filter((i) => i.id !== id), next],
      () => {
        openDetails((now) => (now === opened ? undefined : now));
        closeEditorOf(new Set([id]));
        after?.();
        setUndo({ text: title + " is on today.", ids: new Set([id]), before });
      },
      undefined,
      undefined,
      changes,
    );
  }
  const takeBack = ({ ids, stopped, before }: NonNullable<typeof undo>) =>
    before
      ? saveEntries(
          items.map((i) =>
            ids.has(i.id)
              ? {
                  ...i,
                  date: before.date,
                  area: before.area,
                  kind: before.kind,
                }
              : i,
          ),
          () => {
            setUndo(undefined);
            focusPage();
          },
        )
      : bringBack(ids, stopped);

  const blank = newEntry(view, date);
  const today = view === "Today" && !search;
  const planner = view === "Planner" && !search;
  const hasScreen = ownScreens.includes(view);
  const screenVisible = hasScreen && !entriesOpen && !search;
  const own = account.data?.items;
  const local = useMemo(() => new Set(own?.map((i) => i.id)), [own]);
  const pages = useEntryPages({
    view: screenVisible ? "" : view,
    search,
    local,
  });
  const until = planner ? shift(date, 6) : "";
  const list = entryList(active, records, {
    view,
    date,
    search,
    topics: account.topics,
    until,
    shows: pages.shows,
  });
  // Planner turns by weeks, and goes over weeks ahead that hold nothing.
  const week = {
    earlier:
      list.before ||
      [account.older.entry, ...active.map((i) => i.date)].some(
        (d) => d && d < date,
      )
        ? () => pickDate(shift(date, -7))
        : undefined,
    later:
      list.next || until < now
        ? () =>
            pickDate(
              until < account.from || !list.next || list.next < shift(date, 14)
                ? shift(date, 7)
                : list.next,
            )
        : undefined,
  };
  // What a chosen day or week holds, which decides what can be added to it.
  const chosen = together(
    useHistories(
      today
        ? [period(["agenda"], date), period(["food"], date)]
        : [planner ? period(["agenda"], date, until) : null],
    ),
    useSharedWeek(today ? date : day()),
  );
  // Earlier weeks that a draft copies from. Their routines join it on saving.
  const copied = useHistories(
    Object.values(drafts)
      .flatMap((d) => d.weeks ?? [])
      .map((start) => period(["agenda"], start, shift(start, 6))),
  );
  const due: Item | undefined = list.recalls
    ? {
        ...blank,
        id: "recalls",
        title: plural(list.recalls, "recall") + " due",
        area: "Learn",
      }
    : undefined;
  const workday =
    today &&
    !edited &&
    !items.some((i) => i.id.startsWith(date + "-") && i.kind)
      ? routine(date, mode, items, data.templates?.Work)
      : items;
  const actions = {
    busy,
    edit: (item: Item) =>
      today || planner
        ? openDetails(
            item === due
              ? { kind: "recalls" }
              : list.fixed.has(item.id)
                ? bookedOf(item)
                : { kind: "block", id: item.id },
          )
        : openEditor(item),
    toggle,
    addToday: (item: Item) => addToday(item),
  };

  const editor = edited && (
    <Suspense fallback={loading}>
      <BlockEditor
        key={edited.id}
        {...track}
        entry={edited}
        saved={items.find((i) => i.id === edited.id)}
        change={edit}
        putAll={putAll}
        addToday={(item, changes) => addToday(item, undefined, changes)}
        cancel={closeEditor}
        items={items}
        remove={(after) => takeOut([edited, ...after])}
        canShare={Boolean(saving.home)}
        suggestArea={
          account.model
            ? () =>
                run(async () => {
                  const { category } = await request("classify", {
                    text: edited.title,
                  });
                  if (areas.includes(category))
                    edit({ ...edited, area: category });
                  else fail("No category suggested.");
                })
            : undefined
        }
      />
    </Suspense>
  );
  const weekPlan = (
    <Suspense fallback={loading}>
      <WeekPlan
        start={weekStart}
        // The same day of the week stays as the weeks go by.
        day={
          weekDay
            ? shift(weekStart, daysBetween(monday(weekDay), weekDay))
            : date
        }
        pickDay={pickWeekDay}
        add={(to) => openEditor({ ...blank, date: to })}
        go={(next) => {
          clearFeedback();
          goWeek(next);
        }}
        drafts={drafts}
        change={(next) => {
          clearFeedback();
          changeDrafts((all) => ({ ...all, [weekStart]: next }));
        }}
        data={data}
        records={records}
        copied={copied}
        busy={busy}
        error={error}
        shared={saving.home?.shared}
        revision={account.rev}
        confirm={(planned, changes, after) =>
          saveWeek(planned, changes, (revision) => {
            after(revision);
            // Changes made while this was saving stay in the draft.
            changeDrafts(({ [weekStart]: sent, ...rest }) =>
              sent === draft ? rest : { ...rest, [weekStart]: sent },
            );
          })
        }
        open={actions.edit}
      />
    </Suspense>
  );
  // Never moved to today by itself.
  const late = (
    <EntryGroup
      title="Unfinished from earlier"
      items={unfinished(active, now)}
      {...actions}
    />
  );
  const entries = (
    <>
      {planner && (
        <Suspense fallback={loading}>
          <Planner
            date={date}
            data={data}
            chosen={chosen}
            busy={busy}
            error={track.error}
            save={(next, templates, after) =>
              saveEntries(next, () => after?.(), data.modes, templates)
            }
            office={(time) =>
              openEditor({ ...blank, kind: "block", title: "Office", time })
            }
            routines={() => showRoutines(true)}
            open={templatesOpen}
          />
        </Suspense>
      )}
      {planner && late}
      {planner && (
        <EntryGroup
          title="Unscheduled"
          items={unscheduled(active)}
          {...actions}
        />
      )}
      {!planner && pages.label && (
        <Turns what="entries" {...pages}>
          <small>{pages.label}</small>
        </Turns>
      )}
      <Loaded {...(today || planner ? chosen : pages)} keep={!!search}>
        {today && date === now && (
          <div className="pinNote">
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 17v5M9 3h6l1 7 2 2v2H6v-2l2-2 1-7z" />
            </svg>
            <input
              type="text"
              maxLength={160}
              aria-label="Don't forget note"
              placeholder="Don't forget…"
              value={pinnedNote}
              onChange={(e) => savePin(e.target.value)}
            />
          </div>
        )}
        {today && (list.visible.length > 0 || due) && (
          <NextAction
            items={list.visible}
            due={due}
            running={date === now}
            planned={(i) => list.planned.has(i.id)}
            start={(i) => openDetails({ kind: "block", id: i.id, run: true })}
            {...actions}
          />
        )}
        {today && (
          <Suspense fallback={null}>
            <RecoveryNudge date={date} garmin={readGarmin} />
          </Suspense>
        )}
        <div className={today ? "board" : undefined}>
          <div>
            {today && date === now && late}
            {(today || planner) && date >= now && (
              <Suspense fallback={null}>
                <ToBuy key={date} {...track} date={date} />
              </Suspense>
            )}
            {view === "Life" && !search && (
              <Suspense fallback={loading}>
                <Life
                  {...track}
                  uploadFile={(file) => uploadMedia(file, true)}
                />
              </Suspense>
            )}
            {search.trim() && (
              <Suspense fallback={null}>
                <RecordResults text={search.trim()} />
              </Suspense>
            )}
            <EntryRows
              list={list}
              today={today}
              days={planner}
              span={planner ? shortDate(date) + " to " + shortDate(until) : ""}
              fold={today || (!planner && !search)}
              nothing={
                today
                  ? due
                    ? ""
                    : "No entries for this day."
                  : search
                    ? pages.state === "ready"
                      ? "No matching entries."
                      : ""
                    : pages.later || planner
                      ? "No entries here."
                      : "Nothing here yet. Add an entry or capture an idea."
              }
              mode={mode}
              due={due}
              add={() => openEditor(blank)}
              addWorkday={
                workday !== items
                  ? () => saveEntries(workday, () => {})
                  : undefined
              }
              {...actions}
            />
            {today && date === now && (
              <Suspense fallback={null}>
                <FollowUps {...track} open={() => navigate("Career")} />
              </Suspense>
            )}
            {today &&
              date === now &&
              (() => {
                const pendingToday = items.filter(
                  (i) =>
                    isActive(i) &&
                    i.date === now &&
                    i.status === "Pending" &&
                    !i.shared,
                );
                if (!pendingToday.length) return null;
                return (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      if (
                        !window.confirm(
                          `Move ${pendingToday.length} pending ${pendingToday.length === 1 ? "entry" : "entries"} from today to tomorrow?`,
                        )
                      )
                        return;
                      const tomorrow = shift(now, 1);
                      void putAll(
                        pendingToday.map((i) => ({ ...i, date: tomorrow })),
                      );
                    }}
                  >
                    Push {pendingToday.length} pending to tomorrow
                  </button>
                );
              })()}
            {today &&
              date === now &&
              new Date(date + "T12:00:00Z").getUTCDay() === 0 && (
                <button type="button" onClick={() => navigate("Progress")}>
                  Sunday weekly review
                </button>
              )}
          </div>
          {today && (
            <div>
              {date === now && (
                <Suspense fallback={null}>
                  <Glance
                    records={records}
                    items={items}
                    modes={data.modes}
                    garminCycling={readGarminCycling}
                    open={navigate}
                  />
                </Suspense>
              )}
              <Suspense fallback={null}>
                <TodayMeals
                  {...track}
                  date={date}
                  week={() => navigate("Meals")}
                />
              </Suspense>
            </div>
          )}
        </div>
      </Loaded>
      {planner && <Turns what="entries" {...week} />}
      {!today && !search && (
        <button onClick={() => navigate("Removed")}>Removed entries</button>
      )}
    </>
  );
  const removed = (
    <>
      <Turns what="entries" {...pages} />
      <Loaded {...pages}>
        <Suspense fallback={loading}>
          <RemovedEntries
            items={removedFirst(items).filter(pages.shows)}
            busy={busy}
            purge={(id) =>
              run(async () => {
                const { rev } = await request("purge", {
                  id,
                  rev: account.rev,
                });
                setUndo(undefined);
                session.notice(rev);
              }, true)
            }
            restore={(item) => bringBack(new Set([item.id]))}
          />
        </Suspense>
      </Loaded>
    </>
  );
  function navigate(next: string) {
    opener.current = null;
    showEntries(false);
    showSearch(false);
    showTemplates(false);
    setView(next);
    setSearch("");
    closeEditor();
    clearFeedback();
    setUndo(undefined);
    if (next === "Today") pickDate(day());
  }
  // What was captured, as it is saved.
  function idea() {
    const next = {
      ...newEntry("Inbox", ""),
      id: captureId,
      title: captured.trim(),
    };
    // The one before was saved after all, so this is another idea.
    const known = items.find((i) => i.id === captureId);
    if (known && !same(known, next) && !same(known, onToday(next)))
      next.id = crypto.randomUUID();
    renewCapture(next.id);
    return next;
  }
  function closeCapture() {
    capture("");
    renewCapture(crypto.randomUUID());
    showCapture(false);
    captureTrigger.current?.focus();
  }
  const screen = (
    <Suspense fallback={loading}>
      {view === "Progress" ? (
        <Progress
          revision={account.rev}
          restore={(body) => {
            // A multi-page import can outlive the screen or the sign-in.
            if (current.account !== account.id)
              throw Error("Account changed. Import stopped.");
            return request("restore", body);
          }}
          schedule={(rows, done) => putAll(rows, undefined, done)}
          {...track}
          items={items}
          modes={data.modes}
          entriesOpen={() => showEntries(true)}
          garminCycling={readGarminCycling}
          readNote={readDailyNote}
          removeNote={removeDailyNote}
        />
      ) : view === "Career" ? (
        <Career {...track} />
      ) : view === "Create" ? (
        <Create {...track} />
      ) : view === "Learn" ? (
        <Learn
          {...track}
          items={items}
          put={putAll}
          openSession={(item) => openDetails({ kind: "block", id: item.id })}
        />
      ) : view === "Meals" ? (
        <Meals {...track} />
      ) : (
        <Health
          garmin={readGarmin}
          garminActivities={readGarminCycling}
          {...track}
          items={items}
          meals={() => navigate("Meals")}
        />
      )}
    </Suspense>
  );

  return (
    <Shell
      feedback={
        <Feedback
          error={planner && weekOpen && !edited ? "" : error}
          status={undo && status === "Saved" ? "" : status}
        >
          {/* Always there, so that a screen reader hears the text arrive. */}
          <div aria-live="polite">
            {undo && !edited && status !== "Saving…" && (
              <>
                {!error && <span>{undo.text}</span>}
                {undo.ids.size > 0 && (
                  <button disabled={busy} onClick={() => takeBack(undo)}>
                    Undo
                  </button>
                )}
              </>
            )}
          </div>
        </Feedback>
      }
      captureOpen={captureOpen}
      toggleCapture={toggleCapture}
      view={view}
      inbox={
        own?.filter(
          (i) => isActive(i) && i.area === "Inbox" && i.status === "Pending",
        ).length ?? 0
      }
      account={account.name + " · " + (account.demo ? "Temporary demo" : "IST")}
      navigate={navigate}
      logout={session.leave}
      refreshAccount={session.look}
      download={session.exportAll}
    >
      {offline && (
        <p role="status" className="note">
          Offline. Changes need a connection to save.
        </p>
      )}
      {captureOpen && (
        <div
          className="capturePanel"
          onKeyDown={(e) => {
            if (e.key === "Escape") toggleCapture();
          }}
        >
          <Capture
            busy={busy}
            text={captured}
            change={capture}
            submit={() => {
              const next = idea();
              saveEntries(
                [...items.filter((i) => i.id !== next.id), next],
                () => {
                  closeCapture();
                  setUndo({ text: "Saved to Inbox.", ids: new Set() });
                },
              );
            }}
            addToday={() => addToday(idea(), closeCapture)}
            close={toggleCapture}
          />
        </div>
      )}
      <WorkspaceHeader
        view={view}
        date={date}
        mode={mode}
        progress={
          today && chosen.state === "ready" && list.total
            ? `${list.done} of ${list.total} done.`
            : ""
        }
        busy={busy || chosen.state !== "ready"}
        today={today}
        planner={planner}
        weekOpen={weekOpen}
        searching={!!search}
        editing={!!edited}
        hasEntries={hasScreen && view !== "Meals"}
        entriesOpen={entriesOpen}
        searchable
        searchOpen={searchOpen}
        toggleEntries={() => {
          showEntries(!entriesOpen);
          showSearch(false);
          setSearch("");
        }}
        toggleSearch={() => {
          showSearch(!searchOpen);
          setSearch("");
        }}
        pickDate={pickDate}
        pickMode={(picked) =>
          saveEntries(
            items.map((i) => (i.date === date ? adjust(i, picked) : i)),
            () => {},
            { ...data.modes, [date]: picked },
          )
        }
      />
      {searchOpen && !edited && (
        <Field label="Search">
          <input
            autoFocus
            type="search"
            maxLength={200}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </Field>
      )}
      {screenVisible ? (
        screen
      ) : (
        <div className="workspace">
          <div className="content">
            {view === "Progress" && !search && (
              <p>
                Since {monday(day())} ·{" "}
                {list.visible.filter((i) => i.status === "Skipped").length}{" "}
                skipped ·{" "}
                {list.visible.filter((i) => i.status === "Pending").length}{" "}
                pending
              </p>
            )}
            {planner && !edited && (
              <PlannerViews
                view={
                  weekOpen
                    ? "Plan week"
                    : templatesOpen
                      ? "Templates"
                      : "Entries"
                }
                pick={(name) => {
                  if (weekOpen) clearFeedback();
                  showWeek(name === "Plan week");
                  showTemplates(name === "Templates");
                }}
              />
            )}
            {editor ||
              (planner && weekOpen
                ? weekPlan
                : view === "Removed" && !search
                  ? removed
                  : entries)}
          </div>
        </div>
      )}
      <Suspense fallback={null}>
        {opened?.kind === "session" || opened?.kind === "post" ? (
          <PlannedContent
            {...track}
            {...opened}
            close={() => openDetails(undefined)}
          />
        ) : (
          opened && (
            <BlockDetails
              {...track}
              opened={opened}
              items={items}
              toggle={actions.toggle}
              change={put}
              addToday={actions.addToday}
              remove={(item) => takeOut([item])}
              stop={(item) => {
                const stopped = stopRoutine(data, records, item, now);
                if (stopped) takeOut(stopped.items, stopped);
              }}
              close={() => openDetails(undefined)}
              edit={
                screenVisible
                  ? undefined
                  : (item) => {
                      openDetails(undefined);
                      openEditor(item);
                      opener.current = "entry-" + item.id;
                    }
              }
              go={(area) => {
                openDetails(undefined);
                setView(area);
              }}
            />
          )
        )}
        {routinesOpen && (
          <Routines {...track} close={() => showRoutines(false)} />
        )}
      </Suspense>
    </Shell>
  );
}
