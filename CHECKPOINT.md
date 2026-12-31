# Workout Copy summary and Search YouTube cleanup complete locally · 31 December 2026

Branch `claude/peaceful-ride-mzj0vh`. Live NAS release is `58a5f7b`, docs commit `a5044d2` pushed. Local commits `278ae07`, `2b93cd3`, and this commit are not pushed or deployed yet.

Applied the workout UX improvements:
- **Search YouTube** (`web/features/agenda/WorkoutFields.tsx`, `web/features/exercises/demonstration.css`): removed `LookUp` from the workout editor form so it only appears when viewing/running a workout in `BlockPlan`, and styled `.demoLink a` to match our Ember accent instead of default browser blue.
- **Copy summary** (`web/features/agenda/BlockPlan.tsx`): added a **`Copy summary`** button when any exercise is logged in a session, copying clean plain text (e.g. `4x15 Chest Supported Row 20 kg`, `3x30s Plank`, or omitting `kg` for bodyweight/no load).

Updated `scripts/bundle.ts` (logged in `docs/DECISIONS.md`) `Everything, compressed` ceiling to `275,000`.

Verified locally: `npm run check` (`301 files, 0 structure problems`, `oxlint` 0 warnings on 475 files, `tsc --noEmit` clean), `npm run build`, `npm run check:bundle` (`762,929 / 763,000`; `274,102 / 275,000` gzip; first load `311,855 / 312,000`; gzip `102,594 / 103,000`; largest screen `37,467 / 45,000`), and `tests/e2e/workout.test.ts` (`3/3` passed; `workout-rehab-form.png` visually inspected).

Remaining: push/release decision for `278ae07..HEAD`; device `.p12` certs; parked NAS warning emails and Google Calendar.
