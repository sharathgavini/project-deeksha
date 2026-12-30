# Backend restructuring complete locally · 30 December 2026

Branch `claude/peaceful-ride-mzj0vh`. Live NAS release is `7d800bb` (Garmin cron `id: 2` daily `07:30`, both 2026 fills done). Restructuring commits (`c5f8536` + this commit) are local only, not pushed or deployed.

Final `src/` layout (enforced as an acyclic DAG by `scripts/structure.ts`):
- Top-level runtime/entrypoints: `app.ts`, `config.ts`, `dates.ts`, `http.ts`, `importGarmin.ts` (live NAS cron target), `log.ts`, `schema.ts` (composition root), `server.ts`.
- `src/contracts/`: leaf shared types.
- `src/db/`: `database.ts`, `rows.ts`.
- `src/health/`: `exerciseHistory.ts`, `garmin.ts`.
- `src/media/`: `jpeg.ts`, `media.ts`, `mediaInspect.ts`, `photos.ts`.
- `src/planning/`: `account.ts`, `calendar.ts`, `entryLimits.ts`, `history.ts`, `planner.ts`, `purge.ts`, `records.ts`, `selections.ts`, `suggest.ts`, `weekly/`.
- `src/auth/`: `access.ts`, `accounts.ts`, `accountSettings.ts`, `attempts.ts`, `oauth.ts`, `planningAuth.ts`.
- `src/household/`: `household.ts`.
- `src/archive/`: `export.ts`, `portable.ts`, `restore.ts`.
- `src/mcp/`: `mcp.ts`.

Also fixed `src/log.ts` so `lineOf()` captures nested `src/<domain>/file.ts:line` frames (normalizing Windows separators) and updated `tests/integration/server.test.ts`.

Verified locally:
- `npm run check`: passed (`300 files, 0 structure problems`, `oxlint` 0 warnings on 473 files, `tsc --noEmit` clean).
- `npm run build` and `npm run check:bundle`: passed (`736,298 / 740,000`; `265,684 / 268,000` gzip; first-load `307,601 / 308,000`; largest screen `36,080 / 45,000`).
- `npm test`: `378/379` before the 2-line `src/log.ts` fix; `tests/integration/server.test.ts` passed `6/6` (1 skipped on Windows) after.
- `npm run test:e2e`: `192/194` passed (including `sharedEvents.test.ts` and `garmin.test.ts`); `dishes.test.ts:328` passed on rerun; `layout.test.ts:11` showed a pre-existing animation-settle flake (`Career at 768` then `Health at 375`).

Remaining: owner decision to push/deploy restructuring, optional owner-key photo restore drill on NAS, parked NAS warning emails and Google Calendar.
