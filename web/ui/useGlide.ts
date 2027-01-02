import { useEffect, useRef, useState } from "react";
import { stretch } from "./curve.ts";

export const still = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches;
const ease = (t: number) => 1 - (1 - t) ** 4;

/** Numbers that move to new ones. What is missing now is missing at once. */
export function useGlide(next: (number | null)[], ms = 520) {
  const key = next.join();
  const [now, show] = useState(next);
  const shown = useRef(next);
  const wanted = useRef(next);
  useEffect(() => {
    wanted.current = next;
  });
  useEffect(() => {
    const to = wanted.current;
    const from = stretch(shown.current, to.length);
    const put = (values: (number | null)[]) => show((shown.current = values));
    if (from.join() === key) return;
    if (still()) return put(to);
    let frame = 0,
      start = 0;
    const step = (time: number) => {
      start ||= time;
      const t = Math.min(1, (time - start) / ms);
      put(
        t === 1
          ? to
          : to.map((v, i) =>
              v === null
                ? null
                : (from[i] ?? v) + (v - (from[i] ?? v)) * ease(t),
            ),
      );
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [key, ms]);
  return now.length === next.length ? now : next;
}
