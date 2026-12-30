# Restructuring Phase 1 complete · 30 December 2026

Branch `claude/peaceful-ride-mzj0vh`. Live NAS release is `7d800bb` (pushed earlier; this restructuring commit is local only, not pushed or deployed).

Moved 8 self-contained backend modules with zero behavior change:
- `src/db/`: `database.ts`, `rows.ts`
- `src/health/`: `garmin.ts`, `exerciseHistory.ts`
- `src/media/`: `jpeg.ts`, `media.ts`, `mediaInspect.ts`, `photos.ts`

Kept intentionally at top-level `src/`:
- `src/schema.ts` (composition root importing `*Schema` from all domains)
- `src/importGarmin.ts` (called directly by the live TrueNAS cron job `garmin-job/garmin.sh`)

Extended `scripts/structure.ts` to recognize and enforce one-way rules for `src/db`, `src/health`, and `src/media`. Rewrote relative imports across 40 files in `src/`, `tests/`, and `scripts/`.

Verified locally:
- `npm run check`: passed (`300 files, 0 structure problems`, `oxlint` 0 warnings on 473 files, `tsc --noEmit` clean).
- `npm run build`: passed.
- `npm test`: `379 passed, 0 failed, 3 skipped`.

Live NAS status (unchanged since `7d800bb`): Garmin cron job `id: 2` enabled (daily at `07:30`); both 2026 fills done.

Next: continue phased moves from `docs/RESTRUCTURING.md` (`src/archive/`, `src/auth/`, `src/household/`, `src/planning/`, `src/mcp/`) or push/deploy when ready. Parked: NAS warning emails and Google Calendar.
