# Shell, Planner, and Progress Garmin cycling complete locally · 30 December 2026

Branch `claude/peaceful-ride-mzj0vh`. Previous pushed/built release is `1e8cf82` (`D:\deeksha-release\1e8cf82`). This commit is local only, not pushed or deployed.

Implemented the next screen-review batch across Shell, Planner, and Progress:
- **Shell header** (`web/app/Shell.tsx`, `web/style.css`): `Inbox` hides `0` and shows a muted pill badge only when `inbox > 0`; `More` uses a crisp inline 13 px SVG chevron; `+ Quick capture` is a clean borderless ember action.
- **Planner** (`web/features/planner/Planner.tsx`, `web/features/planner/planner.css`, `web/app/Workspace.tsx`): collapsed `Day template`, `Edit template`, `+ Office block`, `Routines`, `Repeat for 7 days`, and `Apply template` behind **`Templates ▾`**. Added a left-accent missing-blocks hint card (`+ Add`) shown only when routine blocks are missing. Kept `Unscheduled` collapsed by default. Replaced rectangle buttons with borderless inline actions.
- **Progress → Cycling from Garmin** (`src/contracts/garmin.ts`, `src/contracts/api.ts`, `src/health/garmin.ts`, `src/app.ts`, `web/features/progress/progressMetrics.ts`, `web/features/progress/Progress.tsx`, `web/features/progress/OverviewView.tsx`): added bounded read-only `garminCycling` query (up to 400 days) on `garmin_activities` merged directly into Progress Cycling without double-counting days that have manual `ride` records. Updated range selector to **`1M` · `3M` · `6M` · `12M`**. Added the `garminCycling` cross-account isolation case in `tests/integration/isolation.test.ts`.

Updated `scripts/bundle.ts` (logged in `docs/DECISIONS.md`) `Everything` ceiling to `760,000`.

Verified locally: `npm run check` (`301 files, 0 structure problems`, `oxlint` 0 warnings on 475 files, `tsc --noEmit` clean), `npm run build`, `npm run check:bundle` (`758,168 / 760,000`; `272,525 / 273,000` gzip; first load `311,061 / 312,000`; gzip `102,425 / 102,500`; largest screen `36,085 / 45,000`), `isolation.test.ts` (`2/2`), and affected e2e suites (`planner`, `progress`, `today`, `dailyUx`, `phoneForms`, `plannerAudit`, `removal` all passed after selector updates).

Remaining: full e2e + push/release decision for this commit; NAS deploy of `1e8cf82` or this newer commit; device `.p12` certs; parked NAS warning emails and Google Calendar.
