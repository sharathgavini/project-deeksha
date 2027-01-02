import type { PlanStep } from "../../../src/contracts/routines.ts";
import { figures } from "./steps.ts";
import "./stepFigures.css";

// What to do in a step, each amount as a figure with its unit below.
export function StepFigures({
  step,
  large = false,
}: {
  step: PlanStep;
  large?: boolean;
}) {
  const { main, rest } = figures(step);
  return (
    <>
      {main.length > 0 && (
        <span className={"stepFigures" + (large ? " large" : "")}>
          {main.map(([value, unit]) => (
            <span key={unit}>
              <strong>{value}</strong> <small>{unit}</small>
            </span>
          ))}
        </span>
      )}
      {rest && <small className="stepRest">{rest}</small>}
    </>
  );
}
