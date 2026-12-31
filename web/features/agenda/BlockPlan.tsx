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
  const [draftOrder, setDraftOrder] = useState<PlanStep[] | null>(null);
  const [draggingKey, setDraggingKey] = useState<string | null>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const draftRef = useRef<PlanStep[] | null>(null);

  const activeSteps = draftOrder ?? steps;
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
    const changed = next.some((s, i) => s.key !== steps[i]?.key);
    if (changed && !busy) {
      void save([{ ...plan, body: { ...plan.body, steps: next } }]);
    }
  };

  const moveByKey = (index: number, delta: -1 | 1) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= steps.length || busy) return;
    const next = [...steps];
    [next[index], next[nextIdx]] = [next[nextIdx], next[index]];
    commitOrder(next);
  };

  const startDrag = (e: React.PointerEvent<HTMLButtonElement>, key: string) => {
    if (busy || steps.length < 2) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    draftRef.current = [...steps];
    setDraftOrder(draftRef.current);
    setDraggingKey(key);
  };

  const moveDrag = (e: React.PointerEvent<HTMLButtonElement>, key: string) => {
    if (draggingKey !== key || !draftRef.current || !listRef.current) return;
    const items = [...listRef.current.children] as HTMLLIElement[];
    const fromIdx = draftRef.current.findIndex((s) => s.key === key);
    if (fromIdx < 0) return;
    let targetIdx = fromIdx;
    for (let j = 0; j < items.length; j++) {
      const rect = items[j].getBoundingClientRect();
      if (e.clientY >= rect.top && e.clientY <= rect.bottom) {
        targetIdx = j;
        break;
      }
    }
    if (targetIdx !== fromIdx) {
      const next = [...draftRef.current];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(targetIdx, 0, moved);
      draftRef.current = next;
      setDraftOrder(next);
    }
  };

  const cancelDrag = () => {
    if (!draggingKey) return;
    draftRef.current = null;
    setDraggingKey(null);
    setDraftOrder(null);
  };

  const endDrag = () => {
    if (!draggingKey) return;
    const finalOrder = draftRef.current;
    draftRef.current = null;
    setDraggingKey(null);
    setDraftOrder(null);
    if (finalOrder) commitOrder(finalOrder);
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
            <li key={step.key} className={isDragging ? "dragging" : undefined}>
              {activeSteps.length > 1 && (
                <button
                  type="button"
                  className="dragHandle"
                  aria-label={`Reorder ${step.title}`}
                  title="Drag to reorder (or press Up/Down arrows)"
                  disabled={busy}
                  onPointerDown={(e) => startDrag(e, step.key)}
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
