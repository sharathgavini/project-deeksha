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
  const [draggingKey, setDraggingKey] = useState<string | null>(null);
  const [dragFrom, setDragFrom] = useState(-1);
  const [dragTo, setDragTo] = useState(-1);
  const [dragDeltaY, setDragDeltaY] = useState(0);
  const [dragHeight, setDragHeight] = useState(0);
  const [pending, setPending] = useState<{
    base: string;
    order: PlanStep[];
  } | null>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const dragStartY = useRef(0);
  const rowRects = useRef<{ height: number; mid: number }[]>([]);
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

  const startDrag = (
    e: React.PointerEvent<HTMLButtonElement>,
    key: string,
    index: number,
  ) => {
    if (busy || activeSteps.length < 2 || !listRef.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const items = [...listRef.current.children] as HTMLLIElement[];
    rowRects.current = items.map((el) => {
      const r = el.getBoundingClientRect();
      return { height: r.height, mid: r.top + r.height / 2 };
    });
    dragStartY.current = e.clientY;
    setDragHeight(rowRects.current[index]?.height ?? 0);
    setDragDeltaY(0);
    setDragFrom(index);
    setDragTo(index);
    setDraggingKey(key);
  };

  const moveDrag = (e: React.PointerEvent<HTMLButtonElement>, key: string) => {
    if (draggingKey !== key || dragFrom < 0) return;
    const dy = e.clientY - dragStartY.current;
    setDragDeltaY(dy);
    const origin = rowRects.current[dragFrom];
    if (!origin) return;
    const liveMid = origin.mid + dy;
    let nextTo = dragFrom;
    for (let j = 0; j < rowRects.current.length; j++) {
      if (j === dragFrom) continue;
      const other = rowRects.current[j];
      if (j < dragFrom && liveMid < other.mid) {
        nextTo = Math.min(nextTo, j);
      } else if (j > dragFrom && liveMid > other.mid) {
        nextTo = Math.max(nextTo, j);
      }
    }
    if (nextTo !== dragTo) setDragTo(nextTo);
  };

  const cancelDrag = () => {
    if (!draggingKey) return;
    setDraggingKey(null);
    setDragFrom(-1);
    setDragTo(-1);
    setDragDeltaY(0);
    setDragHeight(0);
    rowRects.current = [];
  };

  const endDrag = () => {
    if (!draggingKey) return;
    const from = dragFrom;
    const to = dragTo;
    cancelDrag();
    if (from >= 0 && to >= 0 && from !== to) {
      const next = [...activeSteps];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      commitOrder(next);
    }
  };

  const rowStyle = (i: number): React.CSSProperties | undefined => {
    if (dragFrom < 0) return undefined;
    if (i === dragFrom) {
      return {
        transform: `translate3d(0, ${dragDeltaY}px, 0) scale(1.015)`,
        zIndex: 2,
      };
    }
    let shift = 0;
    if (dragFrom < dragTo && i > dragFrom && i <= dragTo) shift = -dragHeight;
    else if (dragFrom > dragTo && i >= dragTo && i < dragFrom)
      shift = dragHeight;
    return {
      transform: `translate3d(0, ${shift}px, 0)`,
      transition: "transform 160ms cubic-bezier(0.2, 0.8, 0.2, 1)",
    };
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
          const isDragging = draggingKey === step.key;
          return (
            <li
              key={step.key}
              className={isDragging ? "dragging" : undefined}
              style={rowStyle(i)}
            >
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
