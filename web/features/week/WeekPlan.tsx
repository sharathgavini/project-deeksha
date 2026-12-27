import { useMemo, useState } from "react";
import type { Data, Item } from "../../../src/contracts/plan.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import { day, shift, shortDate, weekOf, weekday } from "../../shared/dates.ts";
import {
  period,
  together,
  useHistory,
  type Status,
} from "../../shared/history.ts";
import { active, children } from "../../shared/records.ts";
import { Loaded } from "../../ui/Loaded.tsx";
import { appointments } from "../career/applications.ts";
import { rideText } from "../health/rideFigures.ts";
import { defaults } from "../planner/schedule.ts";
import { Gaps } from "./Gaps.tsx";
import { WeekRow } from "./WeekRow.tsx";
import { WeekSave } from "./WeekSave.tsx";
import { span, WeekTools } from "./WeekTools.tsx";
import {
  attachments,
  empty,
  gaps,
  held,
  leaveOut,
  resolve,
  swap,
  unchanged,
  unswap,
  type Draft,
} from "./draft.ts";
import "./week.css";

// Everything here is a preview until Confirm week.
export function WeekPlan({
  start,
  go: goTo,
  drafts,
  change,
  data,
  records,
  copied,
  busy,
  error,
  confirm,
  open,
  close,
}: {
  start: string;
  go: (start: string) => void;
  // By the Monday of the week. Another week can have one that is not confirmed.
  drafts: Record<string, Draft>;
  change: (draft: Draft) => void;
  data: Data;
  records: Rec[];
  // Whether the earlier weeks that drafts copy from are here.
  copied: Status;
  busy: boolean;
  error: string;
  confirm: (items: Item[], records: Rec[]) => void;
  open: (item: Item) => void;
  close: () => void;
}) {
  const draft = drafts[start] ?? empty;
  const unsaved = Object.keys(drafts)
    .filter((s) => s !== start && !unchanged(drafts[s], data, records))
    .sort();
  const today = day();
  const dates = weekOf(start);
  const shown = together(
    useHistory(period(["agenda"], start, dates[6])),
    copied,
  );
  const ahead = dates.filter((d) => d >= today);
  const [selected, select] = useState("");
  const [note, say] = useState("");
  const { items, added, changed } = resolve(data, draft);
  const waiting = held(data, draft);
  const attached = useMemo(
    () => attachments(data, records, draft),
    [data, records, draft],
  );
  const fixed = appointments(records).map((a) => a.item);
  const usual = data.templates?.Rest ?? defaults("Rest");
  const fresh = new Set(added.map((i) => i.id));
  const moved = new Set(changed.map((i) => i.id));
  const locked = new Set(fixed.map((i) => i.id));
  const movable = (i: Item) =>
    !i.removed &&
    i.status === "Pending" &&
    !!i.time &&
    !!i.kind &&
    i.date >= today;
  function go(next: string) {
    say("");
    select("");
    goTo(next);
  }
  const inWeek = items
    .filter((i) => !i.removed && i.date >= start && i.date <= dates[6])
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  // The routine and topics of a block, including ones the draft would add.
  const contents = [
    ...records.filter(
      (r) => active(r) && ["plan", "study", "rideTarget"].includes(r.kind),
    ),
    ...attached,
  ].map((r) => ({
    entry: (r.body as { entry: string }).entry,
    title:
      r.kind === "plan"
        ? r.body.title
        : r.kind === "rideTarget"
          ? "Target " + rideText(r.body)
          : (children(records, "topic").find((t) => t.id === r.parent)?.body
              .title ?? ""),
  }));
  function apply(next: Draft) {
    const now = resolve(data, next);
    const more =
      now.added.length +
      attachments(data, records, next).length -
      added.length -
      attached.length;
    say(more ? "" : "Nothing to add. Those blocks are already planned.");
    change(next);
  }
  return (
    <section className="week" aria-label="Week plan">
      <div className="weekHead">
        <h2>{span(start)}</h2>
        <div>
          <button
            aria-label="Previous week"
            onClick={() => go(shift(start, -7))}
          >
            ‹
          </button>
          <button aria-label="Next week" onClick={() => go(shift(start, 7))}>
            ›
          </button>
          <button onClick={close}>All entries</button>
        </div>
      </div>
      {unsaved.length > 0 && (
        <p className="weekOthers">
          Also not saved:{" "}
          {unsaved.map((s) => (
            <button key={s} onClick={() => go(s)}>
              {span(s)}
            </button>
          ))}
        </p>
      )}
      <Loaded {...shown}>
        <WeekTools
          start={start}
          ahead={ahead}
          draft={draft}
          data={data}
          records={records}
          apply={apply}
        />
        <div className="days">
          {dates.map((date) => {
            const mode = data.modes[date] ?? "Normal";
            const rows = inWeek
              .filter((i) => i.date === date)
              .concat(fixed.filter((i) => i.date === date))
              .sort((a, b) => a.time.localeCompare(b.time));
            const gap = gaps(date, rows, items, mode, usual);
            return (
              <section key={date} aria-label={weekday(date)}>
                <h3>
                  {weekday(date)} <small>{shortDate(date)}</small>
                  {mode !== "Normal" && (
                    <small>
                      <span className="dot">· </span>
                      {mode} day
                    </small>
                  )}
                </h3>
                {rows.map((item) => {
                  const own = selected === item.id;
                  return (
                    <WeekRow
                      key={item.id}
                      item={item}
                      mark={
                        fresh.has(item.id)
                          ? "New"
                          : moved.has(item.id)
                            ? "Moved"
                            : locked.has(item.id)
                              ? "Interview"
                              : item.status !== "Pending"
                                ? item.status
                                : ""
                      }
                      contents={contents
                        .filter((c) => c.entry === item.id)
                        .map((c) => c.title)}
                      // An interview opens at once, since it is changed in Career.
                      chosen={locked.has(item.id) ? undefined : own}
                      press={() =>
                        locked.has(item.id)
                          ? open(item)
                          : select(own ? "" : item.id)
                      }
                      others={
                        movable(item)
                          ? inWeek.filter(
                              (o) =>
                                o.id !== item.id &&
                                movable(o) &&
                                (o.date !== item.date || o.time !== item.time),
                            )
                          : []
                      }
                      swapWith={(id) => {
                        change(swap(data, draft, item.id, id));
                        say("");
                        select("");
                      }}
                      leaveOut={
                        fresh.has(item.id)
                          ? () => {
                              change(leaveOut(draft, item.id));
                              select("");
                            }
                          : undefined
                      }
                      open={() => open(item)}
                    />
                  );
                })}
                {date >= today && (
                  <Gaps
                    missing={rows.length ? gap.missing : []}
                    clashes={gap.clashes}
                    free={gap.free}
                    bare={!rows.length}
                  />
                )}
              </section>
            );
          })}
        </div>
        <WeekSave
          waiting={waiting}
          canSwapAgain={(i) => movable(i) && dates.includes(i.date)}
          swapAgain={(one, two) => change(swap(data, draft, one, two))}
          keep={(id) => change(unswap(draft, id))}
          counts={[
            [added.length, "new block"],
            [changed.length, "moved block"],
            [attached.length, "routine, topic or target link"],
          ]}
          note={note}
          busy={busy}
          error={error}
          confirm={() => {
            say("");
            confirm([...added, ...changed], attached);
          }}
          discard={() => {
            change(empty);
            say("");
            select("");
          }}
        />
      </Loaded>
    </section>
  );
}
