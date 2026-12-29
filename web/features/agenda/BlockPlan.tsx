import { useState } from "react";
import type { Rec } from "../../../src/contracts/records.ts";
import type { PlanStep } from "../../../src/contracts/routines.ts";
import { shortDate } from "../../shared/dates.ts";
import type { Track } from "../../shared/records.ts";
import { DemoLink, useReducedMotion } from "../exercises/Demonstration.tsx";
import { logText, stateText } from "../health/sessions.ts";
import { shownDemo } from "./workout.ts";
import { logDay, logOf, progress, size } from "./steps.ts";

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
  const moving =
    !useReducedMotion() && steps.some((s) => shownDemo(plan, s, records));
  return (
    <section aria-label="Plan">
      <h3>{title}</h3>
      {objective && <p>{objective}</p>}
      {moving && (
        <div className="actions">
          <button onClick={() => pause(!paused)}>
            {paused ? "Play" : "Pause"} animations
          </button>
        </div>
      )}
      {!steps.length && <p>No exercises yet.</p>}
      <ol className="steps">
        {steps.map((step) => {
          const entry = logOf(records, plan, step.key)?.body;
          const done = entry?.state === "Done";
          return (
            <li key={step.key}>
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
