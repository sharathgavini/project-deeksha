# Garmin Rides and Gym surfaced inside Health · 30 December 2026

Branch `claude/peaceful-ride-mzj0vh`. Includes Planner card/title dedupe, Progress clickable points/`Last recorded`/`Body` tab overlap fix, and Garmin Rides/Gym inside Health.

Added optional `sport?: "cycling" | "strength"` filter to the existing read-only `garminCycling` route (`src/contracts/api.ts`, `src/health/garmin.ts`) with zero new routes or migrations:
- **Health → Rides** (`web/features/health/Rides.tsx`, `web/features/health/Health.tsx`, `web/app/Workspace.tsx`): merges the last 365 days of Garmin cycling rides with manual `ride` records (manual rides win per day, zero double-counting).
- **Health → Gym** (`web/features/health/Health.tsx`): shows `Synced gym sessions` from the last 90 days of Garmin strength/gym activities, marking days already logged in Deeksha while keeping Deeksha-logged exercises as the source of truth.

Updated `scripts/bundle.ts` (logged in `docs/DECISIONS.md`) `Everything` ceilings to `762,000 / 274,000 gzip`.

Verified locally: `npm run check` (`301 files, 0 structure problems`, `oxlint` 0 warnings on 475 files, `tsc --noEmit` clean), `npm run build`, `npm run check:bundle` (`760,453 / 762,000`; `273,313 / 274,000` gzip; first load `311,166 / 312,000`; gzip `102,475 / 102,500`; largest screen `37,278 / 45,000`), `npm test` (`379 passed, 0 failed, 3 skipped`), and `garmin.test.ts` + `training.test.ts` (`4/4` passed).

Remaining: NAS deploy of latest bundle; device `.p12` certs; parked NAS warning emails and Google Calendar.
