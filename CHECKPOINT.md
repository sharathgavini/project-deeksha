# Daily experience enhancements committed locally · 30 December 2026

Branch `claude/peaceful-ride-mzj0vh`. Previous pushed/built release is `4ba5b78` (`D:\deeksha-release\4ba5b78`). This commit is local only, not pushed or deployed.

Implemented all 7 daily experience enhancements:
1. **Groceries buy timing** (`web/features/household/Groceries.tsx`, `src/contracts/buying.ts`): compact `<select>` directly on each grocery line (`No reminder`, `That morning`, `Sunday before`, `Have at home`), writing the existing shared `buy` record.
2. **Pantry / Have at home toggle** (`src/contracts/buying.ts`, `web/features/household/DishRows.tsx`, `web/features/household/Groceries.tsx`, `web/features/household/household.css`): added `"pantry"` to `whens` (no schema migration, excluded from `To buy`, dimmed in `Groceries`).
3. **Weekly meal copy and swap** (`web/features/household/WeekMeals.tsx`): added a top-bar **Copy week** button opening the existing `Templates` / `Copy last week` drawer; `MealDrawer` already provides `Swap`.
4. **Today recovery nudge** (`web/features/health/RecoveryNudge.tsx`, `web/app/Workspace.tsx`): lazy-loaded quiet one-line summary on Today from already-synced Garmin data (sleep, HRV, readiness; zero AI, no medical advice).
5. **Quick repeat last workout** (`web/features/agenda/StepForm.tsx`): added one-tap **Use last session** button to prefill sets/reps/load/unit when no sets are logged yet.
6. **Shared activity presets** (`web/features/planner/EntryEditor.tsx`): one-tap **Gym together** and **Evening walk** buttons on new entries in a household that prefill title, area and `shared: true`.
7. **Garmin sync status under More > Access** (`web/app/Access.tsx`): compact read-only last sync timestamp (backup/cron email alerts remain parked).

Also added an animation-settle wait above `Previous week` / `Next week` in `tests/e2e/garmin.test.ts`.

Verified locally: `npm run check` (`301 files, 0 structure problems`, `oxlint` 0 warnings on 474 files), `npm run build`, `npm run check:bundle` (`738,689 / 740,000`; `266,769 / 268,000` gzip; first-load `307,741 / 308,000`; largest screen `36,080 / 45,000`), `npm test` (`379 passed, 0 failed, 3 skipped`), affected e2e suites (`25/26` + `garmin.test.ts` rerun passed).

Remaining: push/build/deploy decision, optional owner-key photo restore drill on NAS, parked NAS warning emails and Google Calendar.
