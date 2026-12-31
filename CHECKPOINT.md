# Review and test fixes for seated moves, WeekPlan, and routines · 31 December 2026

Branch `claude/peaceful-ride-mzj0vh`. Previous pushed/bundled release was `4f76b56`.

Code review and full test suite caught and fixed 3 real issues:
- **Seated figures above the floor** (`web/features/exercises/moves.ts`): lifted `hipAdduction`, `hipAbduction`, `pecDeckFly`, and `reversePecDeck` (`hip` `15.5` -> `13.8`, seat prop `17` -> `15.3`) so feet stay above the `24.7` floor bound. Updated `tests/unit/agenda.test.ts` assertions for `Hip abduction`/`Hip adduction`/`Standing hip abduction`.
- **WeekPlan button label** (`web/features/week/WeekPlan.tsx`): renamed `Today` -> `This week` so it never collides with the primary `Today` nav button (`dailyUse.test.ts`, `week.test.ts`).
- **Demo SVG test selector** (`tests/e2e/routines.test.ts`): scoped icon assertions to `li a svg` so the 6-dot `GripIcon` drag handle isn't counted as an exercise animation.

Minor follow-up noted (non-blocking): `useRowDrag.tsx` `paint()` shifts sibling rows by `draggedHeight` without the `14px` CSS gap in `.workoutRows` (snaps cleanly on drop).

Verified: `npm test` (377/382 passed before fix; `agenda.test.ts` 8/8 after), `npm run test:e2e` (191/196 on full run; all 5 affected/flaky files passed 25/25 after fix), `npm run check` clean (`oxlint` 0 warnings on 477 files, `tsc --noEmit`, `303 files, 0 structure problems`), `npm run check:bundle` (`769,503 / 770,000`; `276,254 / 277,000` gzip; first load `311,816 / 312,000`; gzip `102,576 / 103,000`; largest screen `37,467 / 45,000`).

Remaining: push and rebuild NAS release bundle when approved; parked NAS warning emails and Google Calendar.
