# Extract useRowDrag.css for workout editor drag handles · 31 December 2026

Branch `claude/peaceful-ride-mzj0vh`. Previous pushed/bundled release was `4f76b56`.

Completed:
- **Shared `useRowDrag.css`** (`web/ui/useRowDrag.css`, `web/ui/useRowDrag.tsx`, `web/ui/records.css`): moved `.dragHandle`, `.dragRow`, `.dragRowHead`, and `.dragRow.dragging` into `useRowDrag.css` imported directly by `useRowDrag.tsx`. Caught via screenshot inspection: previously those styles lived inside `records.css` and were missing on the New Entry workout editor screen, leaving the grip orange and `Remove` unaligned.
- Includes `7d0459d` (dedicated seated `hipAbduction` animation + clean borderless mobile header calendar/search icons) and `4f76b56` (`useRowDrag` across `BlockPlan`, `WorkoutFields`, `RoutineForm`).

Verified locally: `npm run check` clean (`prettier`, `oxlint` 0 warnings on 477 files, `tsc --noEmit`, `303 files, 0 structure problems`), `npm run build`, `npm run check:bundle` (`769,410 / 770,000`; `276,314 / 277,000` gzip; first load `311,816 / 312,000`; gzip `102,579 / 103,000`; largest screen `37,467 / 45,000`). Visual screenshots verified for seated abduction/adduction, workout editor drag handles, mobile Today/Planner headers, and desktop Planner header.

Remaining: push and rebuild NAS release bundle when approved; parked NAS warning emails and Google Calendar.
