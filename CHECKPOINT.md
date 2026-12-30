# Planner polish and Progress clickable points complete locally · 30 December 2026

Branch `claude/peaceful-ride-mzj0vh`. Previous pushed/built release is `07b949c` (`D:\deeksha-release\07b949c`). This commit is local only, not pushed or deployed.

Fixed four real UI issues spotted in live screenshots:
- **Planner template card** (`web/features/planner/Planner.tsx`): renamed `Missing Work template blocks` to **`Work template`** with actual block names previewed (`Cycling · Gym · Office · +N`), and only displays it when the selected day has zero entries.
- **Agenda duplicate title** (`web/features/agenda/Agenda.tsx`): stripped the repeated `item.title · ` prefix from routine `progress` metadata on Planner/Today rows.
- **Progress `No data` + clickable points** (`web/features/progress/Trend.tsx`, `web/features/progress/OverviewView.tsx`, `web/features/progress/ProgressForms.tsx`, `web/features/progress/progress.css`): when the current week has no value but the visible range does, displays the latest recorded value (`Last recorded · date`). Every dot on `Trend` is now clickable (larger transparent hit target) and reveals its date, value, and records inline below the chart. Fixed `MeasureRecords` to label `3M` and `6M` buckets by month instead of week.
- **Progress `Body` / Search overlap** (`web/features/progress/progress.css`): added `margin-right: 56px;` to `.pg-tabs` on desktop so `Body` no longer overlaps the Search icon.

Verified locally: `npm run check` (`301 files, 0 structure problems`, `oxlint` 0 warnings on 475 files, `tsc --noEmit` clean), `npm run build`, `npm run check:bundle` (`759,212 / 760,000`; `272,833 / 273,000` gzip; first load `311,118 / 312,000`; gzip `102,454 / 102,500`; largest screen `36,085 / 45,000`), and `planner`, `progress`, `today` e2e suites (`7/7` passed).

Remaining: Garmin Gym/Rides sync into Health (next item); push/release decision for this commit; device `.p12` certs; parked NAS warning emails and Google Calendar.
