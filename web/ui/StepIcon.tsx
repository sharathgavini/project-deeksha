import type { CSSProperties, ReactNode } from "react";
import { extent, frames, movements, size, type Joint } from "../moves";
import type { Move } from "../track";
import "./stepIcon.css";

// The space a demonstration may take, in pixels.
export const inline = [44, 28] as const;
export const preview = [104, 66] as const;
export type Fit = typeof inline | typeof preview;
// Paused stops where it is. Still shows the working end of the movement.
export type Playing = "playing" | "paused" | "still";

const vars = (name: string, values: readonly number[], unit: string) =>
  Object.fromEntries(
    values.map((v, i) => [
      `--${name}${["from", "half", "to"][i]}`,
      v.toFixed(2) + unit,
    ]),
  );

// One repetition of an exercise, looping beside its title. Every joint turns
// inside the one above it, so limbs stay attached at any point of the loop.
export function StepIcon({
  move,
  fit = inline,
  state = "playing",
}: {
  move: Move;
  fit?: Fit;
  state?: Playing;
}) {
  const { load, prop, front } = movements[move];
  const box = extent(movements[move]);
  // Leaves a pixel around the figure for the line itself.
  const scale = Math.min((fit[0] - 2) / box.width, (fit[1] - 2) / box.height);
  const edge = 1 / scale;
  const far = front ? undefined : "far";
  const { hip, turns } = frames(movements[move]);
  const joint = (name: Joint, x: number, children: ReactNode) =>
    turns[name] && (
      <g transform={`translate(${x})`}>
        <g
          className="joint"
          style={vars("", turns[name], "deg") as CSSProperties}
        >
          {children}
        </g>
      </g>
    );
  const line = (length: number) => <path d={`M0 0H${length}`} />;
  const weight = (part: string, x: number) =>
    load === part && <circle className="load" cx={x} r={size.load} />;
  const arm = (upper: Joint, lower: Joint) =>
    joint(
      upper,
      size.torso,
      <>
        {line(size.arm)}
        {joint(
          lower,
          size.arm,
          <>
            {line(size.arm)}
            {weight("hand", size.arm)}
          </>,
        )}
      </>,
    );
  const leg = (upper: Joint, lower: Joint, foot: Joint) =>
    joint(
      upper,
      0,
      <>
        {line(size.leg)}
        {joint(
          lower,
          size.leg,
          <>
            {line(size.leg)}
            {joint(foot, size.leg, line(size.foot))}
            {weight("foot", size.leg)}
          </>,
        )}
      </>,
    );
  return (
    <svg
      className={"stepIcon " + state}
      viewBox={[
        box.x - edge,
        box.y - edge,
        box.width + 2 * edge,
        box.height + 2 * edge,
      ].join(" ")}
      width={box.width * scale + 2}
      height={box.height * scale + 2}
      data-demo={"move:" + move}
      aria-hidden="true"
    >
      {prop && (
        <path
          className="prop"
          d={"M" + prop.map((line) => line.join("L")).join("M")}
        />
      )}
      <g
        className="body"
        style={
          {
            ...vars(
              "x-",
              hip.map((p) => p[0]),
              "px",
            ),
            ...vars(
              "y-",
              hip.map((p) => p[1]),
              "px",
            ),
          } as CSSProperties
        }
      >
        <g className={far}>{leg("leg2Upper", "leg2Lower", "foot2")}</g>
        {joint(
          "torso",
          0,
          <>
            <g className={far}>{arm("arm2Upper", "arm2Lower")}</g>
            {line(size.torso)}
            {joint("head", size.torso, <circle cx={size.neck} r={size.head} />)}
            {arm("armUpper", "armLower")}
          </>,
        )}
        {leg("legUpper", "legLower", "foot")}
      </g>
    </svg>
  );
}
