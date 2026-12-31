# Workout polish, drag reorder, 24 animations, and review fixes ready for NAS · 31 December 2026

Branch `claude/peaceful-ride-mzj0vh`. Previous live NAS release is `58a5f7b`. This batch (`278ae07..HEAD`) is verified, pushed, and bundled for NAS deploy.

Changes since `a5044d2`:
- **Today pinned note** (`web/app/Workspace.tsx`, `web/style.css`): borderless line with inline pin icon, `44px` touch target, and `:focus-visible` ember outline.
- **Health → Recovery** (`web/features/health/Recovery.tsx`, `web/features/health/recovery.css`): removed redundant heading, 3-column hero row (`Training readiness`, `Sleep`, `Overnight HRV`, responsive `18px`/`22px`), `Today` jump button, disclaimer at bottom.
- **Meals → Week** (`web/features/household/WeekMeals.tsx`, `web/features/household/household.css`): borderless inline `Copy week` / `Copy yesterday` links.
- **Active workouts** (`web/features/agenda/BlockPlan.tsx`, `web/ui/records.css`, `web/features/agenda/WorkoutFields.tsx`, `web/features/exercises/Demonstration.tsx`, `web/features/exercises/demonstration.css`, `web/features/exercises/moves.ts`):
  - Replaced `↑`/`↓` buttons with a 6-dot touch+mouse drag handle (`⋮⋮`, `onPointerCancel` discards draft via `cancelDrag`, `ArrowUp`/`ArrowDown` keyboard support).
  - Removed `Search YouTube` text link and unused `LookUp` export; tapping the demo card (or play-icon card) opens YouTube search.
  - Added copy-pasteable `Copy summary` button for logged exercises.
  - Mapped all 24 requested exercises (`24/24` verified).

Verified locally: `npm run check` clean, `npm run build` clean, `npm run check:bundle` (`765,780 / 766,000`; `275,042 / 276,000` gzip; first load `311,855 / 312,000`; gzip `102,595 / 103,000`; largest screen `37,467 / 45,000`), and `workout`, `workoutDemos`, `demonstrations` e2e suites (`7/7` passed).

Remaining: NAS deploy from release bundle; device `.p12` certs; parked NAS warning emails and Google Calendar.
