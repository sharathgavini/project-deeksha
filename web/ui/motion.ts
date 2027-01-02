import { flushSync } from "react-dom";
import { still } from "./useGlide.ts";

// One spring for everything that moves, as CSS has it in --spring.
const spring = "cubic-bezier(0.22, 1, 0.36, 1)";

/** Changes the screen as one picture fading into the next. What is done after
    it, as a scroll, finds the new screen and belongs to its picture. */
export function glide(change: () => void, after = () => {}) {
  const now = () => {
    flushSync(change);
    after();
  };
  if (!document.startViewTransition || still() || document.hidden) return now();
  const passing = document.startViewTransition(now);
  // A newer one may take its place. Nobody has to hear of that.
  for (const end of [passing.ready, passing.finished]) end.catch(() => {});
}

// The mark of the chosen one of a few slides to the next. It is the ::before of
// the button, so the row needs no element or measuring of its own.
const rows = ".switcher, .pg-tabs, .views, .mobile, .dock";
const chosen = '[aria-pressed="true"], [aria-current]';
function slideMark(e: Event) {
  const row = (e.target as Element).closest?.(rows);
  const before = row?.querySelector(chosen)?.getBoundingClientRect();
  if (!row || !before || still()) return;
  // After React has answered the tap.
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      const next = row.querySelector(chosen);
      const after = next?.getBoundingClientRect();
      if (
        !next ||
        !after?.width ||
        (after.x === before.x && after.y === before.y)
      )
        return;
      next.animate(
        [
          {
            transform: `translate(${before.x - after.x}px, ${before.y - after.y}px) scaleX(${before.width / after.width})`,
          },
          { transform: "none" },
        ],
        { duration: 340, easing: spring, pseudoElement: "::before" },
      );
    }),
  );
}
document.addEventListener("click", slideMark, true);

/** Lets a sheet go down and then closes it. */
export function slideAway(sheet: HTMLElement, from: number, done: () => void) {
  if (still() || innerWidth > 850 || !sheet.animate) return done();
  const going = sheet.animate(
    [{ transform: `translateY(${from}px)` }, { transform: "translateY(100%)" }],
    { duration: 220, easing: "cubic-bezier(0.4, 0, 1, 1)", fill: "forwards" },
  );
  // Also when the page is hidden meanwhile, and the movement never ends.
  let over = false;
  const end = () => {
    if (over) return;
    over = true;
    done();
    going.cancel();
  };
  going.finished.then(end, end);
  setTimeout(end, 400);
}

/** A sheet on a phone follows a finger that pulls its head down. */
export function dragAway(
  head: HTMLElement,
  sheet: HTMLElement,
  close: (from: number) => void,
) {
  let start = 0,
    time = 0,
    by = 0;
  const move = (e: PointerEvent) => {
    by = Math.max(0, e.clientY - start);
    sheet.style.transform = by > 4 ? `translateY(${by}px)` : "";
  };
  const end = (e: PointerEvent) => {
    head.removeEventListener("pointermove", move);
    head.removeEventListener("pointerup", end);
    head.removeEventListener("pointercancel", end);
    sheet.style.transform = "";
    if (by <= 4) return;
    const fast = by / Math.max(1, e.timeStamp - time) > 0.5;
    if (e.type === "pointerup" && (by > 120 || (fast && by > 30)))
      return close(by);
    sheet.animate(
      [{ transform: `translateY(${by}px)` }, { transform: "none" }],
      { duration: 300, easing: spring },
    );
  };
  const begin = (e: PointerEvent) => {
    if (innerWidth > 850 || (e.target as Element).closest("button, a")) return;
    [start, time, by] = [e.clientY, e.timeStamp, 0];
    head.setPointerCapture(e.pointerId);
    head.addEventListener("pointermove", move);
    head.addEventListener("pointerup", end);
    head.addEventListener("pointercancel", end);
  };
  head.addEventListener("pointerdown", begin);
  return () => head.removeEventListener("pointerdown", begin);
}
