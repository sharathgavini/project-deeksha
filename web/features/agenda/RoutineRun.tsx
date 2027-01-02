import { blockArea, ridden } from "./purpose.ts";
import { useEffect, useState } from "react";
import type { Item } from "../../../src/contracts/plan.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import type { PlanStep } from "../../../src/contracts/routines.ts";
import type { Track } from "../../shared/records.ts";
import { leave } from "../../ui/unsaved.ts";
import { DemoIcon, useReducedMotion } from "../exercises/Demonstration.tsx";
import { preview } from "../exercises/StepIcon.tsx";
import { RestTimer } from "../health/RestTimer.tsx";
import { shownDemo } from "./workout.ts";
import { isExercise } from "../health/sessions.ts";
import { StepFigures } from "./StepFigures.tsx";
import { StepForm } from "./StepForm.tsx";
import { logOf } from "./steps.ts";

// One step at a time. Each is saved as it is logged, so leaving halfway keeps
// what is done. The block itself is only completed by its own button.
export function Run({
  plan,
  item,
  toggle,
  symptom,
  back,
  ...track
}: Track & {
  plan: Rec<"plan">;
  item: Item;
  toggle: (item: Item) => void;
  symptom: () => void;
  back: () => void;
}) {
  const { records, media, busy, error } = track;
  const { steps } = plan.body;
  const stateOf = (s: PlanStep) => logOf(records, plan, s.key)?.body.state;
  const [at, go] = useState(() => {
    const first = steps.findIndex((s) =>
      [undefined, "Pending"].includes(stateOf(s)),
    );
    return first < 0 ? steps.length : first;
  });
  const [playing, play] = useState(true);
  const [round, replay] = useState(0);
  const still = useReducedMotion();
  // After the form took the focus, show the step from its start.
  useEffect(() => {
    document.querySelector(".drawer[open]")?.scrollTo(0, 0);
  }, [at]);
  const step = steps[at];
  const count = (state: string) =>
    steps.filter((s) => stateOf(s) === state).length;
  if (!step)
    return (
      <section aria-label="Routine finished">
        <h3>End of {plan.body.title}</h3>
        <p role="status">
          {count("Done")} of {steps.length} steps done
          {count("Partial") > 0 && `, ${count("Partial")} partly done`}
          {count("Skipped") > 0 && `, ${count("Skipped")} skipped`}.
        </p>
        {error && <p role="alert">{error}</p>}
        <div className="actions">
          {item.status === "Pending" && (
            <button
              className="primary"
              disabled={busy}
              onClick={() => {
                toggle(item);
                back();
              }}
            >
              Mark block done
            </button>
          )}
          {blockArea(item) === "Health" && !ridden(item) && (
            <button onClick={symptom}>Log symptom</button>
          )}
          <button onClick={() => go(steps.length - 1)}>Previous step</button>
          <button onClick={back}>Back to details</button>
        </div>
      </section>
    );
  const demo = shownDemo(plan, step, records);
  const shown =
    demo.startsWith("move:") || media.some((m) => "file:" + m.id === demo);
  return (
    <section aria-label="Routine">
      <div className="runHead">
        <small>
          Step {at + 1} of {steps.length}
        </small>
        <button disabled={!at} onClick={() => leave(() => go(at - 1))}>
          Previous step
        </button>
      </div>
      <h3>{step.title}</h3>
      <StepFigures step={step} large />
      {demo && shown ? (
        <div className="runStage">
          <DemoIcon
            key={demo + round}
            demo={demo}
            title={step.title}
            media={media}
            fit={preview}
            state={playing ? "playing" : "paused"}
          />
          {!still && (
            <button
              onClick={() => {
                if (!playing) replay(round + 1);
                play(!playing);
              }}
            >
              {playing ? "Pause demonstration" : "Replay demonstration"}
            </button>
          )}
        </div>
      ) : (
        isExercise(records, step) && (
          <p>No demonstration. Follow the written instructions.</p>
        )
      )}
      {step.instructions && <p className="note">{step.instructions}</p>}
      {step.link && (
        <p>
          <a href={step.link} target="_blank" rel="noreferrer">
            Open resource
          </a>
        </p>
      )}
      {isExercise(records, step) && <RestTimer />}
      <StepForm
        key={step.key}
        {...track}
        plan={plan}
        blockDay={item.date}
        step={step}
        back={back}
        next={() => go(at + 1)}
      />
    </section>
  );
}
