import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { areas, type Item } from "../../src/contracts/plan.ts";
import { NextAction } from "../features/agenda/Agenda.tsx";
import { EntryRows } from "../features/agenda/EntryRows.tsx";
import { entryList, newEntry } from "../features/agenda/entryList.ts";
import type { Opened } from "../features/agenda/opened.ts";
import { mealsFor } from "../features/household/meals.ts";
import { onDay } from "../features/nutrition/intake.ts";
import { asException, EntryEditor } from "../features/planner/EntryEditor.tsx";
import { Planner } from "../features/planner/Planner.tsx";
import { adjust, routine } from "../features/planner/schedule.ts";
import type { Draft } from "../features/week/draft.ts";
import { day, monday, shift } from "../shared/dates.ts";
import { downloadExport } from "../shared/downloadJson.ts";
import {
  HistoryContext,
  period,
  together,
  useHistories,
  useSharedWeek,
} from "../shared/history.ts";
import { plural } from "../shared/plural.ts";
import { Capture, Feedback, Field } from "../ui/Controls.tsx";
import { Loaded, Turns } from "../ui/Loaded.tsx";
import { request } from "./api.ts";
import type { Held } from "./historyState.ts";
import { Shell } from "./Shell.tsx";
import { useSaving, type Session } from "./useAccount.ts";
import { useEntryPages } from "./useEntryPages.ts";
import { WorkspaceHeader } from "./WorkspaceHeader.tsx";

// Each area loads when it is first opened.
const Progress = lazy(() => import("../features/progress/Progress.tsx"));
const Health = lazy(() => import("../features/health/Health.tsx"));
const Career = lazy(() => import("../features/career/Career.tsx"));
const Learn = lazy(() => import("../features/learn/Learn.tsx"));
const BlockDetails = lazy(() => import("../features/agenda/BlockDetails.tsx"));
const Routines = lazy(() => import("../features/agenda/Routines.tsx"));
const TodayMeals = lazy(() => import("../features/household/TodayMeals.tsx"));
const WeekPlan = lazy(() =>
  import("../features/week/WeekPlan.tsx").then((m) => ({
    default: m.WeekPlan,
  })),
);
const ownScreens = ["Career", "Learn", "Health", "Progress"];
const loading = <p role="status">Loading…</p>;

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
  const { data, home, track, saveEntries, saveWeek } = saving;
  const { items } = data;
  const { records } = track;

  const [view, setView] = useState("Today");
  const [date, pickDate] = useState(day());
  const [search, setSearch] = useState("");
  const [searchOpen, showSearch] = useState(false);
  const [entriesOpen, showEntries] = useState(false);
  const [opened, openDetails] = useState<Opened>();
  const [routinesOpen, showRoutines] = useState(false);
  const mode = data.modes[date] || "Normal";

  // Kept here so that a draft week survives a look at another screen. Each week
  // has its own, so confirming one never saves another.
  const [weekOpen, showWeek] = useState(false);
  const [weekStart, goWeek] = useState(() => shift(monday(day()), 7));
  const [drafts, changeDrafts] = useState<Record<string, Draft>>({});
  const draft = drafts[weekStart];

  const [captureOpen, showCapture] = useState(false);
  const [captured, capture] = useState("");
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
    edit(item);
  }

  const closeEditor = () => edit(undefined);
  const saveList = (list: Item[], modes = data.modes) =>
    saveEntries(list, closeEditor, modes);
  const put = (item: Item) =>
    saveList(
      items.some((x) => x.id === item.id)
        ? items.map((x) => (x.id === item.id ? item : x))
        : [...items, item],
    );

  const blank = newEntry(view, date);
  const today = view === "Today" && !search;
  const planner = view === "Planner" && !search;
  const hasScreen = ownScreens.includes(view);
  const screenVisible = hasScreen && !entriesOpen;
  const own = account.data?.items;
  const local = useMemo(() => new Set(own?.map((i) => i.id)), [own]);
  const pages = useEntryPages({
    view: screenVisible || (planner && weekOpen) ? "" : view,
    search,
    local,
  });
  const list = entryList(items, records, {
    view,
    date,
    search,
    topics: account.topics,
    range: pages.range,
    shows: pages.shows,
  });
  // What a chosen day or week holds, which decides what can be added to it.
  const chosen = together(
    useHistories(
      today
        ? [period(["agenda"], date), period(["food"], date)]
        : [planner ? period(["agenda"], date, shift(date, 6)) : null],
    ),
    useSharedWeek(today ? date : day()),
  );
  // Earlier weeks that a draft copies from. Their routines join it on saving.
  const copied = useHistories(
    Object.values(drafts)
      .flatMap((d) => d.weeks ?? [])
      .map((start) => period(["agenda"], start, shift(start, 6))),
  );
  const meals = today
    ? onDay([...records, ...mealsFor(home)], "meal", date)
    : [];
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
                ? { kind: "round", id: item.id.slice("round-".length) }
                : { kind: "block", id: item.id },
          )
        : openEditor(item),
    toggle: (item: Item) =>
      put({ ...item, status: item.status === "Done" ? "Pending" : "Done" }),
  };

  const editor = edited && (
    <EntryEditor
      entry={edited}
      change={edit}
      busy={busy}
      save={(entry) =>
        put(
          asException(
            entry,
            items.find((i) => i.id === entry.id),
          ),
        )
      }
      cancel={closeEditor}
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
  );
  const weekPlan = (
    <Suspense fallback={loading}>
      <WeekPlan
        start={weekStart}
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
        confirm={(planned, changes) =>
          saveWeek(planned, changes, () =>
            // Changes made while this was saving stay in the draft.
            changeDrafts(({ [weekStart]: sent, ...rest }) =>
              sent === draft ? rest : { ...rest, [weekStart]: sent },
            ),
          )
        }
        open={actions.edit}
        close={() => showWeek(false)}
      />
    </Suspense>
  );
  const entries = (
    <>
      {planner && (
        <Planner
          date={date}
          data={data}
          chosen={chosen}
          busy={busy}
          error={error}
          save={(next, templates, after) =>
            saveEntries(
              next,
              () => {
                closeEditor();
                after?.();
              },
              data.modes,
              templates,
            )
          }
          office={(time) =>
            openEditor({ ...blank, kind: "block", title: "Office", time })
          }
          routines={() => showRoutines(true)}
          week={() => showWeek(true)}
        />
      )}
      {pages.label && (
        <div className="turnsBar">
          <Turns what="entries" {...pages} />
          <small>{pages.label}</small>
        </div>
      )}
      <Loaded {...(today ? chosen : pages)} keep={!!search}>
        {today && (
          <NextAction
            items={list.visible}
            due={due}
            planned={(i) => list.planned.has(i.id)}
            start={(i) => openDetails({ kind: "block", id: i.id, run: true })}
            {...actions}
          />
        )}
        <EntryRows
          list={list}
          today={today}
          nothing={
            today
              ? ""
              : search
                ? pages.state === "loading"
                  ? ""
                  : "No matching entries."
                : pages.later
                  ? "No entries here."
                  : "Nothing here yet. Add an entry or capture an idea."
          }
          mode={mode}
          due={due}
          add={() => openEditor(blank)}
          addWorkday={workday !== items ? () => saveList(workday) : undefined}
          {...actions}
        />
        {today && meals.length > 0 && (
          <Suspense fallback={null}>
            <TodayMeals {...track} meals={meals} />
          </Suspense>
        )}
      </Loaded>
    </>
  );
  const screen = (
    <Suspense fallback={loading}>
      {view === "Progress" ? (
        <Progress
          {...track}
          items={items}
          modes={data.modes}
          entriesOpen={() => showEntries(true)}
        />
      ) : view === "Career" ? (
        <Career {...track} />
      ) : view === "Learn" ? (
        <Learn {...track} />
      ) : (
        <Health {...track} items={items} />
      )}
    </Suspense>
  );

  return (
    <Shell
      demo={account.demo}
      captureOpen={captureOpen}
      toggleCapture={toggleCapture}
      view={view}
      inbox={
        own?.filter((i) => i.area === "Inbox" && i.status === "Pending")
          .length ?? 0
      }
      account={account.name + " · " + (account.demo ? "Temporary demo" : "IST")}
      navigate={(next) => {
        opener.current = null;
        showEntries(false);
        showSearch(false);
        setView(next);
        setSearch("");
        closeEditor();
        clearFeedback();
      }}
      logout={session.leave}
      download={downloadExport}
    >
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
            submit={() =>
              saveEntries(
                [
                  ...items,
                  { ...blank, date: "", title: captured.trim(), area: "Inbox" },
                ],
                () => {
                  capture("");
                  showCapture(false);
                  captureTrigger.current?.focus();
                },
              )
            }
          />
          <button onClick={toggleCapture}>Close</button>
        </div>
      )}
      <WorkspaceHeader
        view={view}
        date={date}
        mode={mode}
        busy={busy || chosen.state !== "ready"}
        today={today}
        planner={planner}
        weekOpen={weekOpen}
        searching={!!search}
        editing={!!edited}
        hasEntries={hasScreen}
        entriesOpen={entriesOpen}
        searchable={!screenVisible}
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
          saveList(
            items.map((i) => (i.date === date ? adjust(i, picked) : i)),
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
      <Feedback
        error={planner && weekOpen && !edited ? "" : error}
        status={status}
      />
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
            {editor || (planner && weekOpen ? weekPlan : entries)}
          </div>
        </div>
      )}
      <Suspense fallback={null}>
        {opened && (
          <BlockDetails
            {...track}
            opened={opened}
            items={items}
            toggle={actions.toggle}
            close={() => openDetails(undefined)}
            edit={(item) => {
              openDetails(undefined);
              openEditor(item);
              opener.current = "entry-" + item.id;
            }}
            go={(area) => {
              openDetails(undefined);
              setView(area);
            }}
          />
        )}
        {routinesOpen && (
          <Routines {...track} close={() => showRoutines(false)} />
        )}
      </Suspense>
    </Shell>
  );
}
