import type { CSSProperties } from "react";
import type { Fit, Playing } from "./StepIcon.tsx";
import type { Wrist } from "./wrist.ts";
import "./stepIcon.css";
import "./wristIcon.css";

// Drawn with the palm down. A palm that is up is the same hand turned over.
const Hand = ({ weight }: { weight: boolean }) =>
  weight ? (
    <>
      <circle className="load" cx="18" cy="6" r="11" />
      {/* The back of the hand, fingers around the handle, and the thumb. */}
      <path
        className="skin"
        d="M0 -5Q10 -9 21 -7Q29 -5 28 3Q27 11 19 11Q14 11 14 7L0 5Z"
      />
      <path className="crease" d="M12 2H22" />
      <path className="thumb" d="M4 4L13 7" />
    </>
  ) : (
    <>
      <path
        className="skin"
        d="M0 -5Q8 -8 17 -5.5L33 -3Q36 -0.5 33 1.5L17 4.5L0 5Z"
      />
      <path className="thumb" d="M5 4L14 10" />
    </>
  );
const at = (angle: number, r: number) =>
  [Math.cos, Math.sin]
    .map((f) => (f((angle * Math.PI) / 180) * r).toFixed(1))
    .join(" ");

export function WristIcon({
  wrist,
  fit,
  state,
}: {
  wrist: Wrist;
  fit: Fit;
  state: Playing;
}) {
  const { palm, from, to, weight, cue } = wrist;
  const up = to < 0;
  const turned = palm === "up" ? "scale(1 -1)" : undefined;
  const end = to - Math.sign(to) * 8;
  return (
    <svg
      className={"stepIcon wristIcon " + state}
      viewBox="0 0 84 60"
      width={fit[0]}
      height={fit[1]}
      aria-hidden="true"
    >
      <g transform={`translate(40 ${weight ? 23 : up ? 46 : 13})`}>
        <path className="skin" d="M-40 -9Q-18 -9 0 -5V5Q-18 8 -40 9Z" />
        <g
          className="joint"
          style={
            {
              "--from": from + "deg",
              "--half": (from + to) / 2 + "deg",
              "--to": to + "deg",
            } as CSSProperties
          }
        >
          <circle r="5" />
          <g transform={turned}>
            <Hand weight={weight} />
          </g>
          {/* The other hand, on the side that it pushes. */}
          {!weight && (
            <path className="helper" d={up ? "M25 7V13" : "M25 -9V-13"} />
          )}
        </g>
        {/* Which way it goes. */}
        <path
          className="way"
          d={`M${at(from, 42)}A42 42 0 0 ${up ? 0 : 1} ${at(end, 42)}`}
        />
        <path
          className="tip"
          transform={`translate(${at(end, 42)}) rotate(${end + (up ? 180 : 0)})`}
          d="M-4 0H4L0 6Z"
        />
      </g>
      {/* Too small for words in the list of demonstrations. */}
      {fit[0] >= 80 &&
        cue.split(" ").map((word, i) => (
          <text key={word} y={(up ? 11 : 45) + 12 * i}>
            {word}
          </text>
        ))}
    </svg>
  );
}
