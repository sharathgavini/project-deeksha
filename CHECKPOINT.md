# Seated hipAbduction animation and clean header icons · 31 December 2026

Branch `claude/peaceful-ride-mzj0vh`. Previous pushed/bundled release was `4f76b56`.

Completed:
- **Dedicated `hipAbduction` animation** (`src/contracts/exercises.ts`, `web/features/exercises/moves.ts`): added seated front-view `hipAbduction` (mirror of `hipAdduction`: legs press outward from `75/105` to `25/155`) and restricted `sideLegRaise` to standing side leg raises/standing hip abduction. `Seated Hip Abduction` and `Hip Abduction` now resolve to `move:hipAbduction`; `Seated Hip Adduction` and `Hip Adduction` resolve to `move:hipAdduction`.
- **Header calendar & search icon cleanup** (`web/ui/phone.css`, `web/style.css`): removed heavy bordered boxes around `.datePicker` and `.searchButton` on mobile and added `gap: 8px` to `.utilities` so the calendar, day type, and search controls align cleanly.
- **Note on gym block editor**: `Up`/`Down` buttons were already replaced with drag handles in `4f76b56` (not yet deployed on the NAS).

Verified locally: `exactDemo`/`suggest` checks passed for all abduction/adduction variants, `npm run check` clean (`prettier`, `oxlint` 0 warnings on 477 files, `tsc --noEmit`, `303 files, 0 structure problems`), `npm run build`, `npm run check:bundle` (`769,355 / 770,000`; `276,192 / 277,000` gzip; first load `311,816 / 312,000`; gzip `102,579 / 103,000`; largest screen `37,467 / 45,000`), and `workout`, `workoutDemos`, `demonstrations` e2e suites (`7/7` passed).

Remaining: push and rebuild NAS release bundle when approved; parked NAS warning emails and Google Calendar.
