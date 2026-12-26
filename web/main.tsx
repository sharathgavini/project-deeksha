import React, { useState as state } from "react";
import { createRoot } from "react-dom/client";
import type { Home } from "../src/homeTypes.ts";
import {
  areas,
  modes,
  states,
  type Data,
  type Item,
  type Mutation,
} from "../src/planTypes.ts";
import type { Rec } from "../src/trackTypes.ts";
import { Shell } from "./app/Shell.tsx";
import { AgendaRow, NextAction } from "./features/agenda/Agenda.tsx";
import type { Opened } from "./features/agenda/opened.ts";
import { stepProgress } from "./features/agenda/routines.ts";
import { appointments } from "./features/career/applications.ts";
import { rideProgress } from "./features/health/rideFigures.ts";
import { mealsFor, savedOf, withShared } from "./features/household/meals.ts";
import {
  confirmTick,
  dropTick,
  withPendingTicks,
  type PendingTicks,
} from "./features/household/pendingTicks.ts";
import { dueTopics } from "./features/learn/schedule.ts";
import { onDay } from "./features/nutrition/intake.ts";
import { Planner } from "./features/planner/Planner.tsx";
import { adjust, routine } from "./features/planner/schedule.ts";
import { empty, unchanged, type Draft } from "./features/week/draft.ts";
import { day, monday, shift } from "./shared/dates.ts";
import type { Track } from "./shared/records.ts";
import { same } from "./shared/same.ts";
import { Capture, Feedback, Field } from "./ui/Controls.tsx";
import { Icon } from "./ui/Icon.tsx";
import { ThemeToggle } from "./ui/ThemeToggle.tsx";
import "./style.css";

const Progress = React.lazy(() => import("./features/progress/Progress.tsx"));
const Health = React.lazy(() => import("./features/health/Health.tsx"));

const Career = React.lazy(() => import("./features/career/Career.tsx"));
const BlockDetails = React.lazy(
  () => import("./features/agenda/BlockDetails.tsx"),
);
const Routines = React.lazy(() => import("./features/agenda/Routines.tsx"));
const TodayMeals = React.lazy(
  () => import("./features/household/TodayMeals.tsx"),
);
const Learn = React.lazy(() => import("./features/learn/Learn.tsx"));
const WeekPlan = React.lazy(() =>
  import("./features/week/WeekPlan.tsx").then((m) => ({ default: m.WeekPlan })),
);
async function api(path: string, b: any = {}) {
  const r = await fetch("/" + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(b),
  });
  if (!r.ok)
    throw Error(
      r.status === 409
        ? "Conflict. Reload before editing, or choose another username."
        : r.status === 404 && path === "home"
          ? "That code is not valid or has expired. Ask for a new one."
          : r.status === 422
            ? "Already saved. Look for it, including under Archived."
            : r.status === 429
              ? "Wait one minute and retry."
              : "Could not complete request. Check your details or sign in again.",
    );
  return r.json();
}
function App() {
  const [user, set] = state<any>(),
    [error, err] = state(""),
    [busy, wait] = state(false),
    [join, J] = state(false),
    [view, V] = state("Today"),
    [date, D] = state(day()),
    [search, Q] = state(""),
    [edit, E] = state<Item>(),
    [text, T] = state("");
  const [status, feedback] = state("");

  const [entriesOpen, showEntries] = state(false);
  const [captureOpen, showCapture] = state(false);
  const [opened, openDetails] = state<Opened>();
  const [routinesOpen, showRoutines] = state(false);
  const [searchOpen, showSearch] = state(false);
  // Kept here so that a draft week survives a look at another screen. Each week
  // has its own, so confirming one never saves another.
  const [weekOpen, showWeek] = state(false);
  const [weekStart, goWeek] = state(() => shift(monday(day()), 7));
  const [drafts, changeDrafts] = state<Record<string, Draft>>({});
  const draft = drafts[weekStart] ?? empty;
  const captureTrigger = React.useRef<HTMLElement | null>(null);
  function toggleCapture() {
    if (captureOpen) captureTrigger.current?.focus();
    else captureTrigger.current = document.activeElement as HTMLElement;
    showCapture(!captureOpen);
  }
  // Grocery taps of this page that the server's state may not include yet. How
  // they combine with it is described in household.ts.
  const [pendingTicks, changePendingTicks] = state<PendingTicks>({});
  const tapCounter = React.useRef({
    client: crypto.randomUUID(),
    taps: 0,
    latestOnLine: {} as Record<string, number>,
  });
  const opener = React.useRef<string | null>(null);
  React.useEffect(() => {
    if (edit) return;
    if (opener.current)
      (
        document.getElementById(opener.current) ??
        document.querySelector("main")
      )?.focus();
    opener.current = null;
  }, [!!edit]);
  function openEditor(item: Item) {
    opener.current = document.activeElement?.id || "entry-" + item.id;
    E(item);
  }
  async function run(
    cb: () => Promise<void>,
    saving = false,
    // Whether what was being saved also changed elsewhere.
    touched: (latest: any) => boolean = () => false,
  ) {
    if (busy) return;
    wait(true);
    feedback(saving ? "Saving…" : "");
    err("");
    try {
      await cb();
      feedback(saving ? "Saved" : "");
    } catch (e: any) {
      feedback("");
      const conflict = saving && e.message.startsWith("Conflict");
      // Take in what was saved elsewhere. Open forms keep what was typed, and
      // saving again then builds on the latest version.
      const latest = conflict && (await api("read").catch(() => null));
      if (latest) set(latest);
      err(
        !saving
          ? e.message
          : !conflict
            ? "Save failed. " + e.message
            : !latest
              ? "Conflict. Could not load the latest changes. Try again."
              : touched(latest)
                ? "Conflict. This was also changed elsewhere. Your version is still here, and saving again replaces the other one."
                : "Conflict. Something else changed meanwhile and is now loaded. Your version is still here. Check it and save again.",
      );
    } finally {
      wait(false);
    }
  }
  React.useEffect(() => {
    api("read")
      .then(set)
      .catch(() => set(null));
  }, []);
  if (user === undefined) return <main>Opening…</main>;
  const alert = error && <p role="alert">{error}</p>;
  if (!user)
    return (
      <main className="auth">
        <ThemeToggle />
        <small>DEEKSHA / PERSONAL PLANNER</small>
        <h1>{join ? "Join Deeksha" : "Welcome back"}</h1>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const b = Object.fromEntries(new FormData(e.currentTarget));
            run(async () => {
              await api(join ? "join" : "login", b);
              set(await api("read"));
            });
          }}
        >
          <label>
            Username
            <input name="name" required minLength={2} />
          </label>
          <label>
            Password · 12+ characters
            <input name="password" type="password" minLength={12} required />
          </label>
          {join && (
            <label>
              Invitation code
              <input name="invite" type="password" required />
            </label>
          )}
          {alert}
          <button disabled={busy} className="primary">
            {join ? "Create account" : "Sign in"}
          </button>
          <button type="button" onClick={() => J(!join)}>
            {join ? "Back" : "Use invitation"}
          </button>
        </form>
      </main>
    );
  const data: Data = user.data || { items: [], modes: {} },
    items = data.items,
    mode = data.modes[date] || "Normal";
  function delta(next: Data) {
    const existing = new Set(items);
    return {
      items: next.items.filter((i) => !existing.has(i)),
      modes: Object.fromEntries(
        Object.entries(next.modes).filter(([d, m]) => data.modes[d] !== m),
      ),
    };
  }
  function save(
    list: Item[],
    modes = data.modes,
    capture = false,
    templates?: Data["templates"],
    after?: () => void,
  ) {
    run(
      async () => {
        const next: Data = {
          ...data,
          items: list,
          modes,
          templates: { ...data.templates, ...templates },
        };
        const mutation: Mutation = {
          rev: user.rev,
          data: { ...delta(next), templates },
        };
        const r = await api("save", mutation);
        set((now: any) => ({ ...now, ...r, data: next }));
        if (capture) {
          T("");
          showCapture(false);
          captureTrigger.current?.focus();
        } else E(undefined);
        after?.();
      },
      true,
      (latest) => {
        const now = new Map<string, Item>(
          latest.data?.items.map((i: Item) => [i.id, i]),
        );
        const before = new Map(items.map((i) => [i.id, i]));
        return (
          delta({ ...data, items: list, modes }).items.some(
            (i) => !same(before.get(i.id), now.get(i.id)),
          ) ||
          Object.keys(templates ?? {}).some(
            (t) =>
              !same(
                data.templates?.[t as "Work"],
                latest.data?.templates?.[t as "Work"],
              ),
          )
        );
      },
    );
  }
  // One write for the blocks and what goes in them.
  function saveWeek(planned: Item[], changes: Rec[]) {
    run(async () => {
      const r = await api("save", {
        rev: user.rev,
        data: { items: planned, modes: {} },
        ...(changes.length && { changes }),
      });
      const next = new Map(planned.map((i) => [i.id, i]));
      const kept = items.map((i) => {
        const changed = next.get(i.id) ?? i;
        next.delete(i.id);
        return changed;
      });
      set((now: any) => ({
        ...now,
        ...r,
        data: { ...data, items: [...kept, ...next.values()] },
        records: [...records, ...changes],
      }));
      // Changes made while this was saving stay in the draft.
      changeDrafts(({ [weekStart]: sent, ...rest }) =>
        sent === draft ? rest : { ...rest, [weekStart]: sent },
      );
    }, true);
  }
  function put(i: Item) {
    save(
      items.some((x) => x.id === i.id)
        ? items.map((x) => (x.id === i.id ? i : x))
        : [...items, i],
    );
  }
  const records: Rec[] = user.records ?? [];
  const home: Home | null = user.home
    ? withPendingTicks(user.home, pendingTicks)
    : null;
  const track: Track = {
    records,
    media: user.media ?? [],
    upload: async (file) => {
      if (file.size > 5 * 1024 * 1024)
        throw Error("Keep the file to 5 MB or less.");
      const r = await fetch("/media?name=" + encodeURIComponent(file.name), {
        method: "POST",
        headers: { "Content-Type": "application/octet-stream" },
        body: file,
      }).catch(() => null);
      const saved = await r?.json().catch(() => null);
      if (!r?.ok)
        throw Error(saved?.error ?? "Upload failed. Check the file and retry.");
      set((now: any) => ({
        ...now,
        media: [
          ...(now.media ?? []).filter((m: { id: string }) => m.id !== saved.id),
          saved,
        ],
      }));
      return saved;
    },
    busy,
    error,
    save: (changes, after) =>
      run(
        async () => {
          const r = await api("track", { rev: user.rev, changes });
          const changed = new Map(changes.map((c) => [c.kind + "/" + c.id, c]));
          const kept = records.map((old) => {
            const next = changed.get(old.kind + "/" + old.id);
            changed.delete(old.kind + "/" + old.id);
            return next ?? old;
          });
          set((now: any) => ({
            ...now,
            ...r,
            records: [...kept, ...changed.values()],
          }));
          after?.();
        },
        true,
        (latest) =>
          changes.some(({ kind, id }) => {
            const find = (all: Rec[]) =>
              all.find((r) => r.kind === kind && r.id === id);
            return !same(find(records), find(latest.records));
          }),
      ),
    home,
    share: (changes, after, opened) => {
      // Whether someone else changed any of these since they were opened.
      const clash = (at: Home | null) =>
        changes.some((c) => {
          const from =
            opened?.current.find((o) => o.kind === c.kind && o.id === c.id) ??
            savedOf(home, c);
          const now = savedOf(at, c);
          return (
            from?.archived !== now?.archived || !same(from?.body, now?.body)
          );
        });
      run(
        async () => {
          if (clash(home)) throw Error("Conflict.");
          const r = await api("share", {
            home: home!.id,
            rev: home!.rev,
            // The server notes who saved it.
            changes: changes.map(({ author, ...change }) => change),
          });
          set((now: any) =>
            // A look that finished meanwhile can be newer than this answer.
            now.home?.id === home!.id && now.home.rev < r.rev
              ? { ...now, home: { ...withShared(now.home, changes), ...r } }
              : now,
          );
          after?.();
        },
        true,
        (latest) => {
          const changed = clash(latest.home);
          if (opened)
            opened.current = opened.current.map(
              (o) => savedOf(latest.home, o) ?? o,
            );
          return changed;
        },
      );
    },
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
      api("tick", { home: household, id, body, client, n: tapNumber })
        .then(({ ticks }) =>
          changePendingTicks((pending) =>
            confirmTick(pending, id, tapNumber, ticks),
          ),
        )
        .catch(async () => {
          // A later tap on the line speaks for this one.
          if (tapCounter.current.latestOnLine[id] !== tapNumber) return;
          // It may have been saved even so, which the latest state tells.
          const latest = await api("read").catch(() => null);
          if (latest) set(latest);
          changePendingTicks((pending) => dropTick(pending, id, tapNumber));
          err("The list did not save. Check it and tick again.");
        });
    },
    household: (action, code, after) =>
      run(async () => {
        const r = await api("home", { action, code });
        set((now: any) => ({ ...now, home: r.home }));
        after?.(r.code);
      }),
    refresh: () => {
      if (!home || busy) return;
      const { id, rev, ticks } = home;
      api("home", { id, rev, ticks })
        .then((r) => {
          if (r.same) return;
          set((now: any) => {
            // A save or a look that finished meanwhile is newer than this answer.
            const older =
              now.home?.rev !== rev ||
              (r.home?.id === id && r.home.ticks < now.home.ticks);
            return older ? now : { ...now, home: r.home };
          });
        })
        .catch(() => {});
    },
    importJobs: (jobs, after) =>
      run(async () => {
        const { rev, added } = await api("import", { rev: user.rev, jobs });
        set((now: any) => ({ ...now, rev, records: [...records, ...added] }));
        after(added.length);
      }, true),
  };
  const week = day(-((new Date(day()).getUTCDay() + 6) % 7));
  const agendaView = !search && (view === "Today" || view === "Planner");
  const interviews = agendaView
    ? appointments(records)
        .map((a) => a.item)
        .filter((i) => view === "Planner" || i.date === date)
    : [];
  const fixed = new Set(interviews.map((i) => i.id));
  const progress = new Map(agendaView ? stepProgress(records) : []);
  const planned = new Set(progress.keys());
  if (agendaView)
    for (const [entry, text] of rideProgress(records))
      progress.set(
        entry,
        [text, progress.get(entry)].filter(Boolean).join(" · "),
      );
  const recalls =
    view === "Today" && !search && date === day()
      ? dueTopics(records).length
      : 0;
  const visible = items
    .filter((i) =>
      search
        ? (i.title + " " + i.note).toLowerCase().includes(search.toLowerCase())
        : view === "Today"
          ? i.date === date
          : view === "Progress"
            ? i.date >= week && i.date <= day()
            : view === "Planner"
              ? !!i.date
              : i.area === view,
    )
    .concat(interviews)
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const own = visible.filter((i) => !fixed.has(i.id));
  const done = visible.filter((i) => i.status === "Done").length;
  const blank: Item = {
    id: crypto.randomUUID(),
    title: "",
    note: "",
    status: "Pending",
    date: view === "Inbox" ? "" : date,
    time: "",
    area: areas.includes(view) ? view : "Planner",
  };

  const screen =
    view === "Career" ||
    view === "Learn" ||
    view === "Health" ||
    view === "Progress";
  const screenVisible = screen && !entriesOpen;
  const planner = view === "Planner" && !search;
  const today = view === "Today" && !search;
  const meals = today
    ? onDay([...records, ...mealsFor(home)], "meal", date)
    : [];
  const due: Item | undefined = recalls
    ? {
        ...blank,
        id: "recalls",
        title: `${recalls} ${recalls === 1 ? "recall" : "recalls"} due`,
        area: "Learn",
      }
    : undefined;
  const workday =
    today && !edit && !items.some((i) => i.id.startsWith(date + "-") && i.kind)
      ? routine(date, mode, items, data.templates?.Work)
      : items;
  const actions = {
    busy,
    edit: (i: Item) =>
      agendaView
        ? openDetails(
            i === due
              ? { kind: "recalls" }
              : fixed.has(i.id)
                ? { kind: "round", id: i.id.slice("round-".length) }
                : { kind: "block", id: i.id },
          )
        : openEditor(i),
    toggle: (i: Item) =>
      put({ ...i, status: i.status === "Done" ? "Pending" : "Done" }),
  };
  return (
    <Shell
      demo={user.demo === true}
      captureOpen={captureOpen}
      toggleCapture={toggleCapture}
      view={view}
      inbox={
        items.filter((i) => i.area === "Inbox" && i.status === "Pending").length
      }
      account={user.name + " · " + (user.demo ? "Temporary demo" : "IST")}
      navigate={(a) => {
        opener.current = null;
        showEntries(false);
        showSearch(false);
        V(a);
        Q("");
        E(undefined);
        feedback("");
        err("");
      }}
      logout={() =>
        run(async () => {
          await api("logout");
          location.reload();
        })
      }
      download={() => {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(
          new Blob([
            JSON.stringify({ ...data, records, ...(home && { home }) }),
          ]),
        );
        a.download = "deeksha-" + day() + ".json";
        a.click();
        URL.revokeObjectURL(a.href);
      }}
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
            text={text}
            change={T}
            submit={() =>
              save(
                [
                  ...items,
                  { ...blank, date: "", title: text.trim(), area: "Inbox" },
                ],
                data.modes,
                true,
              )
            }
          />
          <button onClick={toggleCapture}>Close</button>
        </div>
      )}
      <header>
        <h1>
          {search ? (
            "Search"
          ) : today ? (
            <>
              {new Date(date).toLocaleDateString("en-IN", {
                weekday: "long",
                timeZone: "UTC",
              })}
              <span>
                ,{" "}
                {new Date(date).toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "long",
                  timeZone: "UTC",
                })}
              </span>
            </>
          ) : (
            view
          )}
        </h1>
        {!edit && (
          <div className="utilities">
            {screen && (view !== "Progress" || entriesOpen) && (
              <button
                onClick={() => {
                  showEntries(!entriesOpen);
                  showSearch(false);
                  Q("");
                }}
              >
                {entriesOpen
                  ? view === "Career"
                    ? "Applications"
                    : view === "Learn"
                      ? "Topics"
                      : view === "Progress"
                        ? "Progress overview"
                        : "Health overview"
                  : view + " entries"}
              </button>
            )}
            {(today || (planner && !weekOpen)) && (
              <>
                <label
                  className={planner ? "plannerDate" : "datePicker"}
                  title="Choose day (IST)"
                >
                  {!planner && <Icon name="Planner" />}
                  <input
                    type="date"
                    max="9999-12-25"
                    aria-label="Day"
                    value={date}
                    onChange={(e) =>
                      e.target.validity.valid &&
                      e.target.value &&
                      D(e.target.value)
                    }
                  />
                </label>
                <select
                  aria-label="Day mode"
                  disabled={busy}
                  value={mode}
                  onChange={(e) => {
                    const picked = modes[e.target.selectedIndex];
                    save(
                      items.map((i) =>
                        i.date === date ? adjust(i, picked) : i,
                      ),
                      { ...data.modes, [date]: picked },
                    );
                  }}
                >
                  {modes.map((m) => (
                    <option value={m} key={m}>
                      {m} day
                    </option>
                  ))}
                </select>
              </>
            )}
            {!screenVisible && (
              <button
                className="searchButton"
                aria-expanded={searchOpen}
                aria-label="Search"
                onClick={() => {
                  showSearch(!searchOpen);
                  Q("");
                }}
              >
                <Icon name="Search" />
              </button>
            )}
          </div>
        )}
      </header>
      {searchOpen && !edit && (
        <Field label="Search">
          <input
            autoFocus
            type="search"
            value={search}
            onChange={(e) => Q(e.target.value)}
          />
        </Field>
      )}
      <Feedback
        error={planner && weekOpen && !edit ? "" : error}
        status={status}
      />
      {screenVisible ? (
        <React.Suspense fallback={<p role="status">Loading…</p>}>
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
        </React.Suspense>
      ) : (
        <div className="workspace">
          <div className="content">
            {view === "Progress" && !search && (
              <p>
                Since {week} ·{" "}
                {visible.filter((i) => i.status === "Skipped").length} skipped ·{" "}
                {visible.filter((i) => i.status === "Pending").length} pending
              </p>
            )}
            {edit && (
              <form
                className="editor"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (edit.title.trim()) {
                    const previous = items.find((i) => i.id === edit.id);
                    const exception =
                      edit.kind === "routine" &&
                      previous &&
                      (previous.time !== edit.time ||
                        previous.date !== edit.date ||
                        previous.area !== edit.area);
                    put(exception ? { ...edit, kind: "custom" } : edit);
                  }
                }}
              >
                <Field label="Title">
                  <input
                    autoFocus
                    required
                    value={edit.title}
                    onChange={(e) =>
                      E({
                        ...edit,
                        title: e.target.value,
                        kind: edit.kind === "routine" ? "custom" : edit.kind,
                      })
                    }
                  />
                </Field>
                <section>
                  <label>
                    Area
                    <select
                      value={edit.area}
                      onChange={(e) => E({ ...edit, area: e.target.value })}
                    >
                      {areas.map((m) => (
                        <option key={m}>{m}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    State
                    <select
                      value={edit.status}
                      onChange={(e) =>
                        E({ ...edit, status: states[e.target.selectedIndex] })
                      }
                    >
                      {states.map((m) => (
                        <option key={m}>{m}</option>
                      ))}
                    </select>
                  </label>
                </section>
                <section>
                  <label>
                    Date
                    <input
                      type="date"
                      required={edit.kind === "block"}
                      value={edit.date}
                      onChange={(e) => E({ ...edit, date: e.target.value })}
                    />
                  </label>
                  <label>
                    Time
                    <input
                      type="time"
                      required={edit.kind === "block"}
                      value={edit.time}
                      onChange={(e) => E({ ...edit, time: e.target.value })}
                    />
                  </label>
                </section>
                <section>
                  {edit.kind !== "routine" && edit.kind !== "custom" && (
                    <Field label="Entry type">
                      <select
                        value={edit.kind ?? "task"}
                        onChange={(e) =>
                          E({
                            ...edit,
                            kind:
                              e.target.value === "task"
                                ? undefined
                                : (e.target.value as "block" | "goal"),
                          })
                        }
                      >
                        <option value="task">Task</option>
                        <option value="block">Time block</option>
                        <option value="goal">Goal</option>
                      </select>
                    </Field>
                  )}
                  <Field label="Duration (minutes)">
                    <input
                      type="number"
                      min="1"
                      max="1440"
                      required={edit.kind === "block"}
                      value={edit.timing?.minutes ?? ""}
                      onChange={(e) =>
                        E({
                          ...edit,
                          kind: edit.kind === "routine" ? "custom" : edit.kind,
                          timing: e.target.value
                            ? {
                                ...edit.timing,
                                minutes: Number(e.target.value),
                              }
                            : undefined,
                          title:
                            edit.kind === "routine"
                              ? edit.title.replace(
                                  / · (?:optional|\d+ min)$/,
                                  "",
                                )
                              : edit.title,
                        })
                      }
                    />
                  </Field>
                  {edit.timing && (
                    <>
                      <Field label="Actual minutes">
                        <input
                          type="number"
                          min="0"
                          max="1440"
                          value={edit.timing.actual ?? ""}
                          onChange={(e) =>
                            E({
                              ...edit,
                              timing: {
                                ...edit.timing!,
                                actual:
                                  e.target.value === ""
                                    ? undefined
                                    : Number(e.target.value),
                              },
                            })
                          }
                        />
                      </Field>
                      <Field label="Count as focused time">
                        <select
                          value={edit.timing.focused ? "Yes" : "No"}
                          onChange={(e) =>
                            E({
                              ...edit,
                              timing: {
                                ...edit.timing!,
                                focused: e.target.value === "Yes",
                              },
                            })
                          }
                        >
                          <option>No</option>
                          <option>Yes</option>
                        </select>
                      </Field>
                    </>
                  )}
                </section>
                <label>
                  Notes
                  <textarea
                    rows={4}
                    value={edit.note}
                    onChange={(e) => E({ ...edit, note: e.target.value })}
                  />
                </label>
                <button className="primary" disabled={busy}>
                  Save
                </button>
                <button type="button" onClick={() => E(undefined)}>
                  Cancel
                </button>
                {user.model && (
                  <button
                    type="button"
                    onClick={() =>
                      run(async () => {
                        const r = await api("classify", { text: edit.title });
                        if (areas.includes(r.category))
                          E({ ...edit, area: r.category });
                        else err("No category suggested.");
                      })
                    }
                  >
                    Suggest area from title locally
                  </button>
                )}
              </form>
            )}
            {!edit && planner && weekOpen && (
              <React.Suspense fallback={<p role="status">Loading…</p>}>
                <WeekPlan
                  start={weekStart}
                  go={(next) => {
                    feedback("");
                    err("");
                    goWeek(next);
                  }}
                  others={Object.keys(drafts)
                    .filter(
                      (s) =>
                        s !== weekStart && !unchanged(drafts[s], data, records),
                    )
                    .sort()}
                  draft={draft}
                  change={(next) => {
                    feedback("");
                    err("");
                    changeDrafts((all) => ({ ...all, [weekStart]: next }));
                  }}
                  data={data}
                  records={records}
                  busy={busy}
                  error={error}
                  confirm={saveWeek}
                  open={actions.edit}
                  close={() => showWeek(false)}
                />
              </React.Suspense>
            )}
            {!edit && !(planner && weekOpen) && (
              <>
                {planner && (
                  <Planner
                    date={date}
                    data={data}
                    busy={busy}
                    error={error}
                    save={(list, templates, after) =>
                      save(list, data.modes, false, templates, after)
                    }
                    office={(time) =>
                      openEditor({
                        ...blank,
                        kind: "block",
                        title: "Office",
                        time,
                      })
                    }
                    routines={() => showRoutines(true)}
                    week={() => showWeek(true)}
                  />
                )}
                {today && (
                  <NextAction
                    items={visible}
                    due={due}
                    planned={(i) => planned.has(i.id)}
                    start={(i) =>
                      openDetails({ kind: "block", id: i.id, run: true })
                    }
                    {...actions}
                  />
                )}
                <section aria-label="Agenda">
                  <div className="heading">
                    <div>
                      <h2>{today ? "Agenda" : "Entries"}</h2>
                      <small>
                        {done} of {own.length} complete
                        {today &&
                          own.length > 0 &&
                          done === own.length &&
                          (due
                            ? ` · ${recalls} ${recalls === 1 ? "recall" : "recalls"} left`
                            : mode === "Minimum" && " · Minimum plan complete")}
                      </small>
                    </div>
                    <button id="new-entry" onClick={() => openEditor(blank)}>
                      + New entry
                    </button>
                  </div>
                  {workday !== items && (
                    <button disabled={busy} onClick={() => save(workday)}>
                      + Add workday
                    </button>
                  )}
                  {!today && !visible.length && (
                    <p>
                      {search
                        ? "No matching entries."
                        : "Nothing here yet. Add an entry or capture an idea."}
                    </p>
                  )}
                  {due && (
                    <AgendaRow item={due} showDate={false} fixed {...actions} />
                  )}
                  {visible.map((i) => (
                    <AgendaRow
                      key={i.id}
                      item={i}
                      showDate={!today}
                      progress={progress.get(i.id)}
                      fixed={fixed.has(i.id)}
                      {...actions}
                    />
                  ))}
                </section>
                {today && meals.length > 0 && (
                  <React.Suspense fallback={null}>
                    <TodayMeals {...track} meals={meals} />
                  </React.Suspense>
                )}
              </>
            )}
          </div>
        </div>
      )}
      <React.Suspense fallback={null}>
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
              V(area);
            }}
          />
        )}
        {routinesOpen && (
          <Routines {...track} close={() => showRoutines(false)} />
        )}
      </React.Suspense>
    </Shell>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
