import { useState } from "react";
import type { Rec } from "../../../src/contracts/records.ts";
import type { PlanStep } from "../../../src/contracts/routines.ts";
import { shortDate } from "../../shared/dates.ts";
import type { Track } from "../../shared/records.ts";
import { GripIcon, useRowDrag } from "../../ui/useRowDrag.tsx";
import { DemoLink } from "../exercises/Demonstration.tsx";
import { logText, stateText } from "../health/sessions.ts";
import { StepFigures } from "./StepFigures.tsx";
import { shownDemo } from "./workout.ts";
import { logDay, logOf, progress } from "./steps.ts";
import { summaryLine } from "./workoutSummary.ts";

export function Plan({
  plan,
  name,
  day,
  log,
  paused,
  arranging,
  records,
  media,
  busy,
  save,
}: Track & {
  plan: Rec<"plan">;
  // Of the block, which its plan often shares.
  name: string;
  // The day the block is on.
  day: string;
  log: (step: PlanStep) => void;
  paused: boolean;
  // Shows a handle on each exercise.
  arranging: boolean;
}) {
  const { title, objective, steps, day: saved } = plan.body;
  const [copied, setCopied] = useState(false);
  const [pending, setPending] = useState<{
    base: string;
    order: PlanStep[];
  } | null>(null);

  const stepsSig = steps.map((s) => s.key).join("|");
  const activeSteps =
    pending && pending.base === stepsSig ? pending.order : steps;

  const { listRef, handleProps } = useRowDrag((from, to) => {
    const next = [...activeSteps];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    const changed = next.some((s, i) => s.key !== activeSteps[i]?.key);
    if (!changed || busy) return;
    setPending({ base: stepsSig, order: next });
    void save([{ ...plan, body: { ...plan.body, steps: next } }]).then((ok) => {
      if (!ok) setPending(null);
    });
  }, busy);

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

  return (
    <section aria-label="Plan">
      {title !== name && <h3>{title}</h3>}
      {objective && <p>{objective}</p>}
      {summaryLines.length > 0 && (
        <div className="actions">
          <button type="button" onClick={copySummary}>
            {copied ? "Copied summary" : "Copy summary"}
          </button>
        </div>
      )}
      {!activeSteps.length && <p>No exercises yet.</p>}
      <ol className="steps" ref={listRef}>
        {activeSteps.map((step, i) => {
          const entry = logOf(records, plan, step.key)?.body;
          const done = entry?.state === "Done";
          return (
            <li key={step.key}>
              {arranging && activeSteps.length > 1 && (
                <button
                  type="button"
                  className="dragHandle"
                  aria-label={`Reorder ${step.title}`}
                  title="Drag to reorder (or press Up/Down arrows)"
                  disabled={busy}
                  {...handleProps(step.key, i, activeSteps.length)}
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
                <button
                  className="stepName"
                  aria-label={"Log step: " + step.title}
                  onClick={() => log(step)}
                >
                  <b>{step.title}</b>
                  <StepFigures step={step} />
                </button>
                {entry && (stateText(entry.state) || logText(entry)) && (
                  <p className="logged">
                    {[stateText(entry.state), logText(entry)]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                )}
                {entry?.note && <p className="note">{entry.note}</p>}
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
