# Shell, Planner, and Progress Garmin cycling verified locally · 30 December 2026

Branch `claude/peaceful-ride-mzj0vh`. Previous pushed/built release is `1e8cf82` (`D:\deeksha-release\1e8cf82`). Local commits ahead of origin are not pushed or deployed.

Implemented and reviewed:
- **Shell header** (`web/app/Shell.tsx`, `web/style.css`): `Inbox` hides `0` and shows a muted pill badge only when `inbox > 0`; `More` uses a crisp inline 13 px SVG chevron; `+ Quick capture` is a borderless ember action.
- **Planner** (`web/features/planner/Planner.tsx`, `web/features/planner/planner.css`, `web/app/Workspace.tsx`): collapsed templates/routines/office block behind **`Templates ▾`** with a left-accent missing-blocks hint card (`+ Add`) shown only when blocks are missing. Kept `Unscheduled` collapsed by default and replaced rectangle buttons with inline actions.
- **Progress → Cycling from Garmin** (`src/contracts/garmin.ts`, `src/contracts/api.ts`, `src/health/garmin.ts`, `src/app.ts`, `web/features/progress/progressMetrics.ts`, `web/features/progress/Progress.tsx`, `web/features/progress/OverviewView.tsx`): bounded read-only `garminCycling` query (up to 400 days) on `garmin_activities` merged directly into Progress Cycling (manual `ride` wins per day, zero double-counting). Ranges: **`1M` · `8W` · `3M` · `6M` · `12M`**. Added `garminCycling` case in `tests/integration/isolation.test.ts`.

Verified locally: `npm run check` (`301 files, 0 structure problems`, `oxlint` 0 warnings on 475 files, `tsc --noEmit` clean), `npm run build`, `npm run check:bundle` (`758,168 / 760,000`; `272,525 / 273,000` gzip; first load `311,061 / 312,000`; gzip `102,425 / 102,500`; largest screen `36,085 / 45,000`), `npm test` (`379 passed, 0 failed, 3 skipped`), and full `npm run test:e2e` (`187/196` parallel + `23/23` selector-updated rerun for `create`, `dailyFixes`, `demonstrations`, `phoneUse`, `routines`).

Remaining: push/bundle/deploy decision for this batch; next screen review; device `.p12` certs; parked NAS warning emails and Google Calendar.
