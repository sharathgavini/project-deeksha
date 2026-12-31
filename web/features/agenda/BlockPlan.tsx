import { useRef, useState } from "react";
import type { Rec } from "../../../src/contracts/records.ts";
import type { PlanStep } from "../../../src/contracts/routines.ts";
import { shortDate } from "../../shared/dates.ts";
import type { Track } from "../../shared/records.ts";
import { DemoLink, useReducedMotion } from "../exercises/Demonstration.tsx";
import { logText, stateText } from "../health/sessions.ts";
import { shownDemo } from "./workout.ts";
import { logDay, logOf, progress, size } from "./steps.ts";

function summaryLine(
  title: string,
  entry: Rec<"progress">["body"] | undefined,
): string | null {
  if (!entry) return null;
  const sets = entry.sets ?? [];
  if (!sets.length) return entry.state === "Done" ? title : null;
  const n = sets.length;
  const first = sets[0];
  const sameReps =
    first.reps !== null && sets.every((s) => s.reps === first.reps);
  const sameHold =
    first.seconds !== null && sets.every((s) => s.seconds === first.seconds);
  const sameLoad =
    first.load !== null &&
    sets.every((s) => s.load === first.load && s.unit === first.unit);
  const head = sameReps
    ? `${n}x${first.reps} `
    : sameHold
      ? `${n}x${first.seconds}s `
      : sets.some((s) => s.reps !== null)
        ? `${sets.map((s) => s.reps ?? "-").join("/")} `
        : sets.some((s) => s.seconds !== null)
          ? `${sets.map((s) => (s.seconds !== null ? s.seconds + "s" : "-")).join("/")} `
          : `${n} sets `;
  const tail =
    sameLoad && first.load !== null && first.load > 0
      ? ` ${first.load} ${first.unit || "kg"}`
      : "";
  return `${head}${title}${tail}`.trim();
}

function GripIcon() {
  return (
    <svg
      width="12"
      height="16"
      viewBox="0 0 12 16"
      fill="currentColor"
      aria-hidden="true"
    >
      <circle cx="3.5" cy="3" r="1.25" />
      <circle cx="8.5" cy="3" r="1.25" />
      <circle cx="3.5" cy="8" r="1.25" />
      <circle cx="8.5" cy="8" r="1.25" />
      <circle cx="3.5" cy="13" r="1.25" />
      <circle cx="8.5" cy="13" r="1.25" />
    </svg>
  );
}

export function Plan({
  plan,
  day,
  log,
  records,
  media,
  busy,
  save,
}: Track & {
  plan: Rec<"plan">;
  // The day the block is on.
  day: string;
  log: (step: PlanStep) => void;
}) {
  const { title, objective, steps, day: saved } = plan.body;
  const [paused, pause] = useState(false);
  const [copied, setCopied] = useState(false);
  const [pending, setPending] = useState<{
    base: string;
    order: PlanStep[];
  } | null>(null);
  const listRef = useRef<HTMLOListElement>(null);
  // All drag motion updates DOM transforms directly via rAF (zero React re-renders per pixel).
  const drag = useRef<{
    key: string;
    from: number;
    to: number;
    startY: number;
    dy: number;
    raf: number;
    rects: { height: number; mid: number }[];
    els: HTMLLIElement[];
  } | null>(null);

  const stepsSig = steps.map((s) => s.key).join("|");
  const activeSteps =
    pending && pending.base === stepsSig ? pending.order : steps;

  const moving =
    !useReducedMotion() && activeSteps.some((s) => shownDemo(plan, s, records));
  const summaryLines = activeSteps
    .map((step) =>
      summaryLine(step.title, logOf(records, plan, step.key)?.body),
    )
    .filter((l): l is string => l !== null);
  const copySummary = () => {
    if (!summaryLines.length) return;
    void navigator.clipboard
      ?.writeText(summaryLines.join("\n"))
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      })
      .catch(() => {});
  };

  const commitOrder = (next: PlanStep[]) => {
    const changed = next.some((s, i) => s.key !== activeSteps[i]?.key);
    if (changed && !busy) {
      setPending({ base: stepsSig, order: next });
      void save([{ ...plan, body: { ...plan.body, steps: next } }]).then(
        (ok) => {
          if (!ok) setPending(null);
        },
      );
    }
  };

  const moveByKey = (index: number, delta: -1 | 1) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= activeSteps.length || busy) return;
    const next = [...activeSteps];
    [next[index], next[nextIdx]] = [next[nextIdx], next[index]];
    commitOrder(next);
  };

  const paintDrag = () => {
    const d = drag.current;
    if (!d) return;
    d.raf = 0;
    const draggedHeight = d.rects[d.from]?.height ?? 0;
    for (let i = 0; i < d.els.length; i++) {
      const el = d.els[i];
      if (i === d.from) {
        el.style.transform = `translate3d(0, ${d.dy}px, 0) scale(1.015)`;
        el.style.zIndex = "2";
      } else {
        let shift = 0;
        if (d.from < d.to && i > d.from && i <= d.to) shift = -draggedHeight;
        else if (d.from > d.to && i >= d.to && i < d.from)
          shift = draggedHeight;
        el.style.transform = `translate3d(0, ${shift}px, 0)`;
      }
    }
  };

  const clearDragStyles = (els: HTMLLIElement[]) => {
    for (const el of els) {
      el.classList.remove("dragging");
      el.style.transform = "";
      el.style.transition = "";
      el.style.zIndex = "";
    }
  };

  const startDrag = (
    e: React.PointerEvent<HTMLButtonElement>,
    key: string,
    index: number,
  ) => {
    if (busy || activeSteps.length < 2 || !listRef.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const els = [...listRef.current.children] as HTMLLIElement[];
    const rects = els.map((el) => {
      const r = el.getBoundingClientRect();
      return { height: r.height, mid: r.top + r.height / 2 };
    });
    for (let i = 0; i < els.length; i++) {
      els[i].style.transition =
        i === index ? "none" : "transform 160ms cubic-bezier(0.2, 0.8, 0.2, 1)";
    }
    els[index]?.classList.add("dragging");
    drag.current = {
      key,
      from: index,
      to: index,
      startY: e.clientY,
      dy: 0,
      raf: 0,
      rects,
      els,
    };
  };

  const moveDrag = (e: React.PointerEvent<HTMLButtonElement>, key: string) => {
    const d = drag.current;
    if (!d || d.key !== key) return;
    d.dy = e.clientY - d.startY;
    const origin = d.rects[d.from];
    if (origin) {
      const liveMid = origin.mid + d.dy;
      let nextTo = d.from;
      for (let j = 0; j < d.rects.length; j++) {
        if (j === d.from) continue;
        const other = d.rects[j];
        if (j < d.from && liveMid < other.mid) nextTo = Math.min(nextTo, j);
        else if (j > d.from && liveMid > other.mid)
          nextTo = Math.max(nextTo, j);
      }
      d.to = nextTo;
    }
    if (!d.raf) d.raf = requestAnimationFrame(paintDrag);
  };

  const cancelDrag = () => {
    const d = drag.current;
    if (!d) return;
    if (d.raf) cancelAnimationFrame(d.raf);
    clearDragStyles(d.els);
    drag.current = null;
  };

  const endDrag = () => {
    const d = drag.current;
    if (!d) return;
    if (d.raf) cancelAnimationFrame(d.raf);
    const { from, to, els } = d;
    clearDragStyles(els);
    drag.current = null;
    if (from >= 0 && to >= 0 && from !== to) {
      const next = [...activeSteps];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      commitOrder(next);
    }
  };

  return (
    <section aria-label="Plan">
      <h3>{title}</h3>
      {objective && <p>{objective}</p>}
      {(moving || summaryLines.length > 0) && (
        <div className="actions">
          {moving && (
            <button onClick={() => pause(!paused)}>
              {paused ? "Play" : "Pause"} animations
            </button>
          )}
          {summaryLines.length > 0 && (
            <button type="button" onClick={copySummary}>
              {copied ? "Copied summary" : "Copy summary"}
            </button>
          )}
        </div>
      )}
      {!activeSteps.length && <p>No exercises yet.</p>}
      <ol className="steps" ref={listRef}>
        {activeSteps.map((step, i) => {
          const entry = logOf(records, plan, step.key)?.body;
          const done = entry?.state === "Done";
          return (
            <li key={step.key}>
              {activeSteps.length > 1 && (
                <button
                  type="button"
                  className="dragHandle"
                  aria-label={`Reorder ${step.title}`}
                  title="Drag to reorder (or press Up/Down arrows)"
                  disabled={busy}
                  onPointerDown={(e) => startDrag(e, step.key, i)}
                  onPointerMove={(e) => moveDrag(e, step.key)}
                  onPointerUp={endDrag}
                  onPointerCancel={cancelDrag}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowUp") {
                      e.preventDefault();
                      moveByKey(i, -1);
                    } else if (e.key === "ArrowDown") {
                      e.preventDefault();
                      moveByKey(i, 1);
                    }
                  }}
                >
                  <GripIcon />
                </button>
              )}
              <button
                className="toggle"
                aria-label={"Step done: " + step.title}
                aria-pressed={done}
                aria-disabled={busy}
                onClick={() =>
                  !busy &&
                  save([
                    progress(plan, step.key, {
                      ...entry,
                      state: done ? "Pending" : "Done",
                      day: logDay(entry, day),
                    }),
                  ])
                }
              >
                <span>{done ? "✓" : ""}</span>
              </button>
              <div>
                <b>{step.title}</b>
                {size(step) && <small>{size(step)}</small>}
                {step.instructions && (
                  <p className="note">{step.instructions}</p>
                )}
                {entry && (stateText(entry.state) || logText(entry)) && (
                  <p className="logged">
                    {[stateText(entry.state), logText(entry)]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                )}
                {entry?.note && <p className="note">{entry.note}</p>}
                <div className="actions">
                  <button
                    aria-label={"Log step: " + step.title}
                    onClick={() => log(step)}
                  >
                    Log
                  </button>
                  {step.link && (
                    <a href={step.link} target="_blank" rel="noreferrer">
                      Open resource
                    </a>
                  )}
                </div>
              </div>
              <DemoLink
                title={step.title}
                demo={shownDemo(plan, step, records)}
                search={!!plan.body.category && !!step.category}
                media={media}
                paused={paused}
              />
            </li>
          );
        })}
      </ol>
      <small>
        {saved ? "Saved for " + shortDate(saved) + ". " : ""}
        {plan.parent && "Later edits to the routine do not change this plan."}
      </small>
    </section>
  );
}
