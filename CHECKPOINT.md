# Current state · 29 December 2026

New here? Read docs/HANDOFF.md first.

**Expanded Garmin recovery fields (committed locally, not pushed/deployed):**
- Verified on NAS: `training_readiness`, `recovery_hours`, and `acute_load` are `null` in `garmin-mcp` for `2026-12-21`.
- Added all non-null fields reported by `garmin-mcp` across `scripts/nas/garmin.mjs`, `src/contracts/garmin.ts`, `src/garmin.ts`, and `web/features/health/Recovery.tsx`: sleep stages (`deepMinutes`, `lightMinutes`, `remMinutes`, `awakeMinutes`, `napMinutes`), `sleepNeedMinutes`, `sleepNeedBaselineMinutes`, `sleepStress`, `sleepAvgHr`, `avgSpo2`, `lowestSpo2`, `avgRespiration`, `batteryChange`, `hrvStatus`, `hrvWeeklyAvg`, `hrvHigh`, `hrvMin`, `hrvMax`, `batteryLow`, `batteryMorning`, `batteryEvening`, and `maxStress`.
- Also includes `f2576ad` (`ScreenBoundary` showing **Reload needed** instead of blank screen on stale chunks).

**Verified locally:** `npm run check`, `npm run build`, `tests/integration/garmin.test.ts` and `tests/e2e/garmin.test.ts` (2 passed).

**NAS app:** `bcccd8f` running, per owner.

**Next:** Owner approves push and new NAS release bundle, installs it, copies updated `garmin.mjs` into `/mnt/scg_pool_1/apps/deeksha/garmin-job/`, and runs `sync`.
