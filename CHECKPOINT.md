# Today layout redesign complete locally · 30 December 2026

Branch `claude/peaceful-ride-mzj0vh`. Previous pushed/built release is `364815e` (`D:\deeksha-release\364815e`). This commit is local only, not pushed or deployed.

Implemented the approved Today redesign (`web/features/agenda/Agenda.tsx`, `web/features/agenda/EntryRows.tsx`, `web/style.css`, `web/features/household/TodayMeals.tsx`, `web/features/household/todayMeals.css`):
- **Agenda & Next up:** deduplicated the `Next up` item from the Agenda list, added a flush-right toggle button inside `Next up`, muted completed checkboxes so orange is reserved for active actions, and collapsed completed rows into `X done · Show` when a day has 4+ entries and 2+ done.
- **Daily card:** pulled **Water** and **Supplements & meds** out of `Meals` into a dedicated `Daily` card. Water shows a droplet icon, total in litres, only `+100 ml` and `+200 ml`, and transient `Undo` shown only right after tapping.
- **Supplements & meds:** moved `+ Add` onto the `Supplements & meds` row (no ambiguity with Water) and kept active items crisp white with dose-form icons while auto-collapsing the list when all items are done (`X/Y · Show`).
- **Meals:** strictly meals, keeping logged meals visible as quiet history (`Logged` tag), with a compact `Recent: + ...` quick-log row.

Updated `scripts/bundle.ts` (logged in `docs/DECISIONS.md`) to `757,000 / 273,000 gzip / 312,000 first / 102,500 first gzip / 45,000 screen` and updated `tests/e2e/dailyUx.test.ts` and `tests/e2e/today.test.ts`.

Verified locally: `npm run check` (`301 files, 0 structure problems`, `oxlint` 0 warnings on 475 files, `tsc --noEmit` clean), `npm run build`, `npm run check:bundle` (`755,855 / 757,000`; `272,014 / 273,000` gzip; first load `310,469 / 312,000`; gzip `102,321 / 102,500`; largest screen `36,085 / 45,000`), `npm test` (`379 passed, 0 failed, 3 skipped`), and `tests/e2e/dailyUx.test.ts` + `tests/e2e/today.test.ts` (`5/5` passed; 375 px mobile and desktop screenshots visually inspected).

Remaining: push/build/deploy decision for local commits; device `.p12` certs; optional owner-key photo restore drill; parked NAS warning emails and Google Calendar.
