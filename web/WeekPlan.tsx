import { useMemo, useState } from "react";
import {
  day,
  defaults,
  endTime,
  templates,
  type Data,
  type Item,
  type Template,
} from "./plan";
import { active, appointments, children, type Rec } from "./track";
import { rideText } from "./training";
import { shortDate } from "./ui/Records";
import { Field } from "./ui/Controls";
import {
  attachments,
  copyWeek,
  empty,
  gaps,
  held,
  leaveOut,
  monday,
  resolve,
  shift,
  swap,
  templateDay,
  unswap,
  weekOf,
  type Draft,
} from "./week";
import "./week.css";

const weekday = (date: string, style: "long" | "short" = "long") =>
  new Date(date).toLocaleDateString("en-IN", {
    weekday: style,
    timeZone: "UTC",
  });
const span = (start: string) =>
  shortDate(start) + " – " + shortDate(shift(start, 6));
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function Swap({
  item,
  others,
  swapWith,
}: {
  item: Item;
  others: Item[];
  swapWith: (id: string) => void;
}) {
  const [other, choose] = useState("");
  return (
    <>
      <Field label={"Swap " + item.title + " with"}>
        <select
          autoFocus
          value={other}
          onChange={(e) => choose(e.target.value)}
        >
          <option value="">Choose a block</option>
          {others.map((o) => (
            <option key={o.id} value={o.id}>
              {weekday(o.date, "short")} {o.time} · {o.title}
            </option>
          ))}
        </select>
      </Field>
      <button disabled={!other} onClick={() => swapWith(other)}>
        Swap times
      </button>
    </>
  );
}

// Everything here is a preview until Confirm week.
export function WeekPlan({
  start,
  go: goTo,
  others: unsaved,
  draft,
  change,
  data,
  records,
  busy,
  error,
  confirm,
  open,
  close,
}: {
  start: string;
  go: (start: string) => void;
  // Other weeks with a draft that is not confirmed.
  others: string[];
  draft: Draft;
  change: (draft: Draft) => void;
  data: Data;
  records: Rec[];
  busy: boolean;
  error: string;
  confirm: (items: Item[], records: Rec[]) => void;
  open: (item: Item) => void;
  close: () => void;
}) {
  const today = day();
  const dates = weekOf(start);
  const ahead = dates.filter((d) => d >= today);
  const [picked, pickSource] = useState("");
  const [target, pickTarget] = useState("");
  const [template, pickTemplate] = useState<Template>("Work");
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
  const sources = [
    ...new Set(
      data.items
        .filter((i) => i.date && i.date < start && i.kind && i.kind !== "goal")
        .map((i) => monday(i.date)),
    ),
  ]
    .sort()
    .reverse()
    .slice(0, 12);
  const source = sources.includes(picked) ? picked : (sources[0] ?? "");
  const count = added.length + changed.length + attached.length;
  const fresh = new Set(added.map((i) => i.id));
  const moved = new Set(changed.map((i) => i.id));
  const locked = new Set(fixed.map((i) => i.id));
  const movable = (i: Item) =>
    i.status === "Pending" && !!i.time && !!i.kind && i.date >= today;
  function go(next: string) {
    say("");
    select("");
    goTo(next);
  }
  const inWeek = items
    .filter((i) => i.date >= start && i.date <= dates[6])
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
      {ahead.length > 0 ? (
        <div className="weekTools">
          {source ? (
            <div>
              <Field label="Copy from">
                <select
                  value={source}
                  onChange={(e) => pickSource(e.target.value)}
                >
                  {sources.map((s) => (
                    <option key={s} value={s}>
                      {span(s)}
                    </option>
                  ))}
                </select>
              </Field>
              <button
                onClick={() =>
                  apply(copyWeek(data, records, draft, source, start, today))
                }
              >
                Copy week
              </button>
            </div>
          ) : (
            <p>No earlier week to copy yet. Start from a template.</p>
          )}
          <div>
            <Field label="Template">
              <select
                value={template}
                onChange={(e) => pickTemplate(e.target.value as Template)}
              >
                {templates.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </Field>
            <Field label="For">
              <select
                value={ahead.includes(target) ? target : ""}
                onChange={(e) => pickTarget(e.target.value)}
              >
                <option value="">Every day</option>
                {ahead.map((d) => (
                  <option key={d} value={d}>
                    {weekday(d)}
                  </option>
                ))}
              </select>
            </Field>
            <button
              onClick={() =>
                apply(
                  (ahead.includes(target) ? [target] : ahead).reduce(
                    (next, d) =>
                      templateDay(
                        data,
                        next,
                        d,
                        data.templates?.[template] ?? defaults(template),
                      ),
                    draft,
                  ),
                )
              }
            >
              Add template
            </button>
          </div>
        </div>
      ) : (
        <p>This week is over. Go to a later week to plan.</p>
      )}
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
                const mark = fresh.has(item.id)
                  ? "New"
                  : moved.has(item.id)
                    ? "Moved"
                    : locked.has(item.id)
                      ? "Interview"
                      : item.status !== "Pending"
                        ? item.status
                        : "";
                const inside = contents
                  .filter((c) => c.entry === item.id)
                  .map((c) => c.title);
                const chosen = selected === item.id;
                const others = inWeek.filter(
                  (o) =>
                    o.id !== item.id &&
                    movable(o) &&
                    (o.date !== item.date || o.time !== item.time),
                );
                return (
                  <div
                    key={item.id}
                    className={
                      "weekRow" +
                      (mark === "New" || mark === "Moved" ? " draft" : "")
                    }
                  >
                    <button
                      className="weekItem"
                      aria-expanded={locked.has(item.id) ? undefined : chosen}
                      onClick={() =>
                        locked.has(item.id)
                          ? open(item)
                          : select(chosen ? "" : item.id)
                      }
                    >
                      <time>
                        {item.time || "Anytime"}
                        {item.time && item.timing && !item.timing.optional && (
                          <span>
                            –{endTime(item.time, item.timing.minutes)}
                          </span>
                        )}
                      </time>
                      <span>
                        {item.title}
                        {(mark || inside.length > 0) && (
                          <small>
                            {mark && <b>{mark}</b>}
                            {mark && inside.length > 0 && " · "}
                            {inside.join(" · ")}
                          </small>
                        )}
                      </span>
                    </button>
                    {chosen && (
                      <div className="weekActions">
                        {movable(item) && others.length > 0 && (
                          <Swap
                            item={item}
                            others={others}
                            swapWith={(id) => {
                              change(swap(data, draft, item.id, id));
                              say("");
                              select("");
                            }}
                          />
                        )}
                        {fresh.has(item.id) ? (
                          <button
                            onClick={() => {
                              change(leaveOut(draft, item.id));
                              select("");
                            }}
                          >
                            Leave out
                          </button>
                        ) : (
                          <button onClick={() => open(item)}>Details</button>
                        )}
                      </div>
                    )}
                  </div>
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
      <div className="weekSave">
        {waiting.length > 0
          ? waiting.map((group) => {
              const [one, two] = group;
              const again =
                group.length === 2 &&
                group.every((i) => movable(i) && dates.includes(i.date)) &&
                (one.date !== two.date || one.time !== two.time);
              return (
                <div key={one.id} role="alert" className="weekHeld">
                  <p>
                    Conflict. {group.map((i) => i.title).join(" or ")} changed
                    after you swapped them, so{" "}
                    {group.length === 2 ? "neither has" : "none of them have"}{" "}
                    moved.
                  </p>
                  {again && (
                    <button
                      disabled={busy}
                      onClick={() => change(swap(data, draft, one.id, two.id))}
                    >
                      Swap again
                    </button>
                  )}
                  <button
                    disabled={busy}
                    onClick={() => change(unswap(draft, one.id))}
                  >
                    Keep as they are
                  </button>
                </div>
              );
            })
          : error && <p role="alert">{error}</p>}
        <span role="status">
          {count
            ? [
                added.length && plural(added.length, "new block"),
                changed.length && plural(changed.length, "moved block"),
                attached.length &&
                  plural(attached.length, "routine, topic or target link"),
              ]
                .filter(Boolean)
                .join(", ") + ". Not saved yet."
            : waiting.length
              ? "Answer the conflict first."
              : note || "No changes to confirm."}
        </span>
        <div>
          <button
            className="primary"
            disabled={busy || !count || waiting.length > 0}
            onClick={() => {
              say("");
              confirm([...added, ...changed], attached);
            }}
          >
            {busy ? "Saving…" : "Confirm week"}
          </button>
          {(count > 0 || waiting.length > 0) && (
            <button
              disabled={busy}
              onClick={() => {
                change(empty);
                say("");
                select("");
              }}
            >
              Discard
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

function Gaps({
  missing,
  clashes,
  free,
  bare,
}: ReturnType<typeof gaps> & { bare: boolean }) {
  if (bare) return <p className="gap">Nothing planned</p>;
  return (
    <>
      {clashes.length > 0 && (
        <p className="gap clash">Same time: {clashes.join("; ")}</p>
      )}
      {missing.length > 0 && (
        <p className="gap">Missing: {missing.join(", ")}</p>
      )}
      {free.length > 0 && <p className="gap">Free: {free.join(", ")}</p>}
    </>
  );
}
