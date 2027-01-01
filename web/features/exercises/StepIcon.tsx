import type { CSSProperties, ReactNode } from "react";
import type { Move } from "../../../src/contracts/exercises.ts";
import {
  bandFrames,
  extent,
  frames,
  loopFrames,
  movements,
  mixPoint,
  size,
  type Joint,
  type Point,
} from "./moves.ts";
import "./stepIcon.css";

// The space a demonstration may take, in pixels: in the selector's list, beside
// an exercise title and as the preview to confirm.
export const small = [52, 36] as const;
export const thumb = [84, 60] as const;
export const preview = [118, 82] as const;
export type Fit = typeof small | typeof thumb | typeof preview;
// Paused stops where it is. Still shows the working end of the movement.
export type Playing = "playing" | "paused" | "still";

const vars = (name: string, values: readonly number[], unit: string) =>
  Object.fromEntries(
    values.map((v, i) => [
      `--${name}${["from", "half", "to"][i]}`,
      v.toFixed(2) + unit,
    ]),
  );

// One repetition of an exercise by a solid figure, looping beside its title.
// Every joint turns inside the one above it, so limbs stay attached at any
// point of the loop.
export function StepIcon({
  move,
  fit = thumb,
  state = "playing",
}: {
  move: Move;
  fit?: Fit;
  state?: Playing;
}) {
  const { load, prop, front, band, round, loop } = movements[move];
  const box = extent(movements[move]);
  const scale = Math.min(fit[0] / box.width, fit[1] / box.height);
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
  const line = (length: number, width: number) => (
    <path d={`M0 0H${length}`} strokeWidth={width} />
  );
  const weight = (part: string, x: number) =>
    load === part && <circle className="load" cx={x} r={size.load} />;
  // The gap is a wider arm in the background colour, which keeps the arm
  // readable in front of the body.
  const arm = (upper: Joint, lower: Joint, gap = 0) =>
    joint(
      upper,
      size.torso,
      <>
        {line(size.arm, size.armWidth + gap)}
        {joint(
          lower,
          size.arm,
          <>
            {!gap && !turns.hand && weight("hand", size.arm)}
            {!gap && band && upper === "armUpper" && (
              <path
                className="grip"
                d={`M${size.arm} -1V1`}
                strokeWidth={size.prop}
              />
            )}
            {line(size.arm, size.armWidth + gap)}
            {upper === "armUpper" &&
              joint(
                "hand",
                size.arm,
                <>
                  {!gap && weight("hand", size.hand)}
                  {line(size.hand, size.armWidth + gap)}
                </>,
              )}
          </>,
        )}
      </>,
    );
  const leg = (upper: Joint, lower: Joint, foot: Joint) =>
    joint(
      upper,
      0,
      <>
        {line(size.leg, size.legWidth)}
        {joint(
          lower,
          size.leg,
          <>
            {line(size.leg, size.legWidth)}
            {joint(foot, size.leg, line(size.foot, size.legWidth))}
            {weight("foot", size.leg)}
          </>,
        )}
      </>,
    );
  const near = leg("legUpper", "legLower", "foot");
  // The far leg stands just behind the near one unless it moves too.
  const far = (
    <g className={front ? undefined : "far"}>
      {turns.leg2Upper ? (
        leg("leg2Upper", "leg2Lower", "foot2")
      ) : (
        <g transform={`translate(${-size.behind})`}>{near}</g>
      )}
    </g>
  );
  const path = (points: readonly Point[]) =>
    ({
      ...vars(
        "x-",
        points.map((p) => p[0]),
        "px",
      ),
      ...vars(
        "y-",
        points.map((p) => p[1]),
        "px",
      ),
    }) as CSSProperties;
  const rope = (spans: string[]) => (
    <path
      className="band"
      d="M0 0H1"
      strokeWidth={loop ? 0.6 : 0.36}
      style={
        Object.fromEntries(
          spans.map((span, i) => ["--b" + i, span]),
        ) as CSSProperties
      }
    />
  );
  const span = ({ angle, length }: { angle: number; length: number }) =>
    `rotate(${angle.toFixed(2)}deg) scaleX(${length.toFixed(2)})`;
  return (
    <svg
      className={"stepIcon " + state}
      viewBox={[box.x, box.y, box.width, box.height].join(" ")}
      width={box.width * scale}
      height={box.height * scale}
      aria-hidden="true"
    >
      {box.y + box.height >= size.floor && (
        <path
          className="floor"
          d={`M${box.x} ${size.floor - 0.1}H${box.x + box.width}`}
          strokeWidth={0.2}
        />
      )}
      {prop && (
        <path
          className="prop"
          d={"M" + prop.map((line) => line.join("L")).join("M")}
          strokeWidth={size.prop}
        />
      )}
      {/* A ball is held between the far leg and the near one. */}
      {round && (
        <>
          <g className="body" style={path(hip)}>
            {far}
          </g>
          {round.map(({ r, from, to, roller }, i) => (
            <circle
              key={i}
              className={roller ? "body roller" : "body load"}
              r={r}
              style={path([from, mixPoint(from, to), to])}
            />
          ))}
        </>
      )}
      <g className="body" style={path(hip)}>
        {!round && far}
        {joint(
          "torso",
          0,
          <>
            <g className={front ? undefined : "far"}>
              {arm("arm2Upper", "arm2Lower")}
            </g>
            {line(size.torso, size.torsoWidth)}
            {joint(
              "head",
              size.torso,
              <>
                {line(size.neck, size.armWidth)}
                <circle cx={size.neck} r={size.head} />
                {joint("nose", size.neck, line(size.nose, 0.7))}
              </>,
            )}
          </>,
        )}
        {near}
        {joint(
          "torso",
          0,
          <>
            <g className="gap">{arm("armUpper", "armLower", 0.45)}</g>
            {arm("armUpper", "armLower")}
          </>,
        )}
      </g>
      {band && (
        <g transform={`translate(${band.join(" ")})`}>
          {rope(bandFrames(movements[move]).map(span))}
        </g>
      )}
      {loop &&
        rope(
          loopFrames(movements[move]).map(
            (it) =>
              `translate(${it.at.map((v) => v.toFixed(2) + "px")}) ${span(it)}`,
          ),
        )}
    </svg>
  );
}
