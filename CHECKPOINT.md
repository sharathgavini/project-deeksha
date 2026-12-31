# Review fixes for pin note and Recovery hero complete locally · 31 December 2026

Branch `claude/peaceful-ride-mzj0vh`. Live NAS release is `58a5f7b`, docs commit `a5044d2` pushed. Local commits `278ae07` and this commit are not pushed or deployed yet.

Applied the two review fixes:
- **`.pinNote` accessibility & touch target** (`web/style.css`): raised `min-height` from `36px` to `44px` and replaced `outline: none` with a `:focus-visible` ember outline.
- **`dl.recoveryHero` mobile sizing** (`web/features/health/recovery.css`): set `18px` font size on narrow screens and `22px` at `min-width: 600px` so `"8 h 18 min"` fits comfortably in 3 columns at 375 px.

Updated `scripts/bundle.ts` (logged in `docs/DECISIONS.md`) `Everything` ceiling to `763,000`.

Verified locally: `npm run check` (`301 files, 0 structure problems`, `oxlint` 0 warnings on 475 files, `tsc --noEmit` clean), `npm run build`, `npm run check:bundle` (`762,014 / 763,000`; `273,670 / 274,000` gzip; first load `311,855 / 312,000`; gzip `102,593 / 103,000`; largest screen `37,467 / 45,000`), and `garmin.test.ts` + `today.test.ts` (`4/4` passed).

Remaining: push/release decision for `278ae07..HEAD`; device `.p12` certs; parked NAS warning emails and Google Calendar.
