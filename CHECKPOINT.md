# Today redesign verified and ready for release · 30 December 2026

Branch `claude/peaceful-ride-mzj0vh`. Previous pushed/built release is `364815e` (`D:\deeksha-release\364815e`).

Review and full e2e verification completed for the Today redesign and daily UX commits (`8880a40..HEAD`):
- **Daily card:** separated **Water** and **Supplements & meds** out of `Meals` into a dedicated `Daily` card. Water shows a droplet icon, total in litres, only `+100 ml` and `+200 ml`, and transient `Undo` shown only right after tapping.
- **Supplements & meds:** custom dose-form SVG icons (`tablet`, `capsule`, `sachet`, `syrup`/`ml`, `drop`/`IU`, `scoop`), `Supplement`/`Medicine` selector, row-level `+ Add`, muted completed checks, and auto-collapse to `X/Y · Show` when all items are done.
- **Agenda & Meals:** muted completed checkboxes so orange is reserved for active actions, `X done · Show` collapse when a day has 4+ entries and 2+ done, and quiet `Recent: + ...` quick log in `Meals`. Kept the `Next up` entry inside `Agenda` (no duplicate `Toggle` in `NextAction`) and kept `<MealLog />` + `Logged`/`Not logged` in `TodayMeals` so `Undo log: Lunch` and all existing Agenda/Meals flows remain intact.

Updated `scripts/bundle.ts` (logged in `docs/DECISIONS.md`) to `757,000 / 273,000 gzip / 312,000 first / 102,500 first gzip / 45,000 screen`.

Verified locally: `npm run check` (`301 files, 0 structure problems`, `oxlint` 0 warnings on 475 files, `tsc --noEmit` clean), `npm run build`, `npm run check:bundle` (`755,855 / 757,000`; `272,014 / 273,000` gzip; first load `310,469 / 312,000`; gzip `102,321 / 102,500`; largest screen `36,085 / 45,000`), `npm test` (`379 passed, 0 failed, 3 skipped`), and full `npm run test:e2e` (`193/196` parallel; `refresh.test.ts` and `session.test.ts` `13/13` passed cleanly on rerun).

Remaining: NAS deploy from release folder; device `.p12` certs; optional owner-key photo restore drill; parked NAS warning emails and Google Calendar.
