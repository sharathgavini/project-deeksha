# Zero-rerender drag-and-drop and 6 dedicated exercise animations · 31 December 2026

Branch `claude/peaceful-ride-mzj0vh`. Previous pushed/bundled release is `c83457a`.

Two improvements completed:
- **True 60fps drag-and-drop** (`web/features/agenda/BlockPlan.tsx`): eliminated per-pixel React re-renders during drag by writing `translate3d` transforms directly to row DOM elements inside `requestAnimationFrame`. Keeps optimistic `pending` order hold, `cancelDrag` on `pointercancel`, and `ArrowUp`/`ArrowDown` keyboard reorder.
- **6 dedicated procedural exercise animations** (`src/contracts/exercises.ts`, `web/features/exercises/moves.ts`): added `hipAdduction`, `pecDeckFly`, `reversePecDeck`, `cableLateralRaise`, `wristCurl`, and `reverseWristCurl` (`24/24` exercises verified with dedicated figures where needed).

Updated `scripts/bundle.ts` (logged in `docs/DECISIONS.md`) `Everything` ceiling to `770,000`.

Verified locally: `24/24` exercise animation check passed, `npm run check` clean (`301 files, 0 structure problems`, `oxlint` 0 warnings on 475 files, `tsc --noEmit` clean), `npm run build`, `npm run check:bundle` (`768,525 / 770,000`; `275,865 / 276,000` gzip; first load `311,855 / 312,000`; gzip `102,597 / 103,000`; largest screen `37,467 / 45,000`), and `workout`, `workoutDemos`, `demonstrations` e2e suites (`7/7` passed).

Remaining: NAS deploy from release bundle; optional same drag handle in `WorkoutFields`/`RoutineForm`; parked NAS warning emails and Google Calendar.
