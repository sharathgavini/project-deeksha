import { useEffect, useState } from "react";
import { compareBody, reading, type Reading } from "./body.ts";
import { shortDate } from "../../shared/dates.ts";
const marks = [
  ["chest", 78, 36],
  ["arm", 100, 12],
  ["waist", 124, 28],
  ["hip", 154, 36],
  ["thigh", 192, 15],
] as const;
export default function BodyMap({ a, b }: { a: Reading; b: Reading }) {
  const [progress, seek] = useState(0);
  const [play, toggle] = useState(false);
  const [reduced, reduce] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const change = () => {
      reduce(media.matches);
      toggle(false);
    };
    media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, []);
  useEffect(() => {
    if (!play || reduced || progress >= 100) return;
    const timer = setTimeout(() => {
      seek(progress + 1);
      if (progress >= 99) toggle(false);
    }, 30);
    return () => clearTimeout(timer);
  }, [play, reduced, progress]);
  if (!marks.some(([key]) => compareBody(a, b, key) !== null)) return null;
  return (
    <details
      onToggle={(e) => {
        if (!e.currentTarget.open) toggle(false);
      }}
    >
      <summary>Body view</summary>
      <p>
        Illustration only. Orange markers show relative change between paired
        tape readings. The outline is fixed.
      </p>
      <svg viewBox="0 0 296 320" aria-hidden="true">
        <g fill="currentColor" opacity=".14">
          <circle cx="112" cy="29" r="22" />
          <path d="M99 45 Q99 53 79 55 Q60 56 59 86 L43 172 Q42 189 55 181 L78 100 Q88 129 75 157 L82 294 Q70 309 83 310 H101 L111 175 H113 L123 310 H141 Q154 309 142 294 L149 157 Q136 129 146 100 L169 181 Q182 189 181 172 L165 86 Q164 56 145 55 Q125 53 125 45Z" />
        </g>
        {marks.map(([key, y, width]) => {
          const delta = compareBody(a, b, key);
          if (delta === null) return null;
          const x = key === "arm" ? 159 : key === "thigh" ? 131 : 112;
          const w =
            width *
            (1 +
              Math.max(-0.5, Math.min(0.5, delta / reading(a, key)!)) *
                (reduced ? 1 : progress / 100));
          return (
            <g key={key}>
              <path
                d={`M${x - width} ${y}h${width * 2}`}
                stroke="currentColor"
                strokeWidth="6"
                opacity=".25"
              />
              <path
                d={`M${x - w} ${y}h${2 * w}`}
                stroke="var(--accent)"
                strokeWidth="3"
              />
              <text x="192" y={y + 4} fill="currentColor" fontSize="13">
                {key} {delta > 0 ? "+" : ""}
                {delta}
              </text>
            </g>
          );
        })}
      </svg>
      {!reduced && (
        <>
          <label>
            {shortDate(a.day)} → {shortDate(b.day)}
            <input
              type="range"
              min="0"
              max="100"
              value={progress}
              aria-label="Illustration position"
              onChange={(e) => {
                toggle(false);
                seek(Number(e.target.value));
              }}
            />
          </label>
          <button
            onClick={() => {
              if (progress === 100) seek(0);
              toggle(!play);
            }}
          >
            {play ? "Pause" : "Play"}
          </button>
        </>
      )}
    </details>
  );
}
