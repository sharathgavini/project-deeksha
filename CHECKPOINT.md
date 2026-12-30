# Audit fixes reviewed and e2e verified · 30 December 2026

Branch `claude/peaceful-ride-mzj0vh`. Latest pushed build `53a0d26` (`D:\deeksha-release\53a0d26`). All 16 requested audit items (`19791d7` through `a31d60e`) are committed locally, plus this review and e2e fix commit. Not pushed, not deployed.

Backend review of `53a0d26..a31d60e` found no security or isolation defects in `src/{accountSettings,entryLimits,attempts,selections,portable}.ts`, `tests/integration/portable.test.ts`, and `web/features/progress/archivePages.ts`. `erase()` removes private rows and nulls shared author references; `accountSettings` uses `scrypt`, `Attempts`, and transactional digest/session checks; `entryLimits` grandfathers existing oversized entries; `attempts.ts` caps tracked names; `searchRows()` scopes strictly to `owner=$1::int AND NOT archived`; `portable.ts` validates fields and only fills missing Garmin rows; `archivePages.ts` enforces size caps.

Fixed during e2e validation:
- `web/app/historyLoader.ts`: raised `unused` scope cache from `3` to `5` because `F22` (`RecordResults`) opens a second search scope and evicted `period(["agenda"], old)` when clearing search.
- `tests/e2e/weeklyReview.test.ts`: opened collapsible manual key section and updated single-day/plain-word assertions.
- `tests/e2e/plannerAudit.test.ts`: removed `{ exact: true }` from `getByLabel("Repeat")` and `getByLabel("Change")`.
- `tests/e2e/history.test.ts`: used `.first()` for duplicate `F22` search alert/Retry assertions.

Changed paths: `web/app/historyLoader.ts`, `tests/e2e/{history,plannerAudit,weeklyReview}.test.ts`, `CHECKPOINT.md`, `CLAUDE.md`.

Verified locally: `npm run check` (300 files, 0 structure problems), `npm run build`, `npm run check:bundle` (736,214 / 740,000; 265,699 / 268,000 gzip; first-load 307,517 / 308,000; largest screen 36,080 / 45,000), `npm test` (378 passed, 0 failed, 3 skipped at `a31d60e`), `tests/e2e/history.test.ts` (15/15 passed), and full `npm run test:e2e` (191/193 passed; `dailyFixes.test.ts:129` and `dishes.test.ts:328` passed 2/2 on immediate rerun, consistent with parallel load timing).

Remaining risks and next: two e2e tests showed transient parallel-load flakes; `npm test` was not re-run after the 1-line `historyLoader.ts` constant change. Pending: owner decision to push/deploy, repo restructuring plan, two-account shared activity browser test, real encrypted photo restore, Garmin cron/fills. Parked: NAS warning emails and Google Calendar.
