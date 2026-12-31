# Add Today button to Planner WeekPlan view · 31 December 2026

Branch `claude/peaceful-ride-mzj0vh`. Previous pushed/bundled release was `4f76b56`.

Completed:
- **WeekPlan `Today` button** (`web/features/week/WeekPlan.tsx`): added a `Today` button in `.weekHead` when viewing any week other than the current week (`start !== weekOf(today)[0]`), jumping straight back to the week containing today. Single-day Today/Planner (`Back to today` in `WorkspaceHeader.tsx`) and `web/ui/Calendar.tsx` (`Today`) already had quick jumps.
- Includes `accfa0a` (`useRowDrag.css` extracted so workout editor drag handles render properly), `7d0459d` (dedicated seated `hipAbduction` animation + clean borderless mobile header calendar/search icons), and `4f76b56` (`useRowDrag` across `BlockPlan`, `WorkoutFields`, `RoutineForm`).

Verified locally: `npm run check` clean (`prettier`, `oxlint` 0 warnings on 477 files, `tsc --noEmit`, `303 files, 0 structure problems`), `npm run build`, `npm run check:bundle` (`769,483 / 770,000`; `276,286 / 277,000` gzip; first load `311,816 / 312,000`; gzip `102,573 / 103,000`; largest screen `37,467 / 45,000`).

Remaining: push and rebuild NAS release bundle when approved; parked NAS warning emails and Google Calendar.
