# Current state · 29 December 2026

New here? Read docs/HANDOFF.md first.

**Focused Garmin Recovery view (committed locally, not pushed/deployed):**
- `web/features/health/Recovery.tsx` now displays only the 6 requested metrics: Sleep, Sleep score, Overnight HRV, Resting HR, Average stress, and Training readiness. Verified with `npm run check` and `tests/e2e/garmin.test.ts` (1 passed).
- Awaiting `garmin-mcp` tool list from owner to check whether any other tool exposes training readiness.

**Previous pushed commit:** `48c8ee1` on `origin/claude/peaceful-ride-mzj0vh` (`D:\deeksha-release\48c8ee1` built).

**Verified locally:** `npm run check`, `npm run build`, `tests/integration/garmin.test.ts` and `tests/e2e/garmin.test.ts` (2 passed).

**NAS app:** `bcccd8f` running, per owner.

**Next:** Owner approves push and new NAS release bundle, installs it, copies updated `garmin.mjs` into `/mnt/scg_pool_1/apps/deeksha/garmin-job/`, and runs `sync`.
