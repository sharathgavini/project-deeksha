# Audit fixes complete locally · 30 December 2026

Branch `claude/peaceful-ride-mzj0vh`. Latest pushed build `53a0d26` (`D:\deeksha-release\53a0d26`). All 16 requested audit items are now built and committed locally (not pushed, not deployed):

- Learn (`19791d7`): `F17` (reviews continue every 30 days), `F31` (correct saved attempts/recalls in place).
- Account and security (`2daefd2`): `F29` (credentials, sessions, removal), `AQ-15` (Planner length bounds), `AQ-21` (socket-aware sign-in throttle).
- Shared meals (`b044887`): `F16` (guard past shared meal history), `AQ-22` (reject outside member portions).
- Planner and search (`6908332`, `287bf67`): `F23` (task repeats), `F30` (Inbox conversion), `F34` (bulk week edits and undo), `F32` (detachable plans), `F22` (broader private search).
- Health (`9407771`): `F25` (completed training separate from measured activity), `F33` (archive/restore check-ins).
- Progress and portable archive (this commit): `F21` (12-month view and date jump), `F19` (version 2 portable archive with photos, media and Garmin history; gap-filling restore).

Changed in this commit: `src/{app,export,portable,restore}.ts`, `src/contracts/reporting.ts`, `web/features/progress/{OverviewView,PatternsView,Progress,Trend}.tsx`, `web/features/progress/{archivePages,progressMetrics}.ts`, `web/features/progress/progress.css`, `scripts/bundle.ts`, `docs/DECISIONS.md`, `tests/integration/{isolation,portable}.test.ts`, `tests/unit/progress/measures.test.ts`, `SCOPE.md`, `CHECKPOINT.md`, `CLAUDE.md`.

Verified locally: formatted 7 files, typed `portable.test.ts`, updated total bundle ceiling in `scripts/bundle.ts` (736,214 / 740,000; 265,731 / 268,000 gzip; first-load and per-screen limits unchanged). `npm run check` (300 files, 0 structure problems), `npm run build`, `npm run check:bundle`, and `npm test` passed (**378 passed, 0 failed, 3 skipped**). Browser tests (`npm run test:e2e`) were not run per the no-browser instruction.

Next: run `npm run test:e2e` when browser validation is lifted, independent review (`c2204fe` to HEAD), repo restructuring plan, and owner decision to push/deploy. Parked: NAS warning emails and Google Calendar. Open: Garmin cron/fills, two-account shared activity test, real encrypted photo restore.
