# Pin note, Recovery, and WeekMeals polish complete locally · 31 December 2026

Branch `claude/peaceful-ride-mzj0vh`. Previous pushed/live NAS release is `58a5f7b` (`D:\deeksha-release\58a5f7b`), docs commit `a5044d2` pushed. This commit is local only, not pushed or deployed.

Applied three targeted polish improvements:
- **Today pinned note** (`web/app/Workspace.tsx`, `web/style.css`): replaced the full-width bordered input box (which looked like a search bar) with a quiet borderless line and inline pin icon.
- **Health → Recovery** (`web/features/health/Recovery.tsx`, `web/features/health/recovery.css`): dropped the redundant `<h2>Garmin recovery</h2>`, promoted `Training readiness`, `Sleep`, and `Overnight HRV` to a 3-column hero row above the detail metrics, moved the disclaimer note below the days list, and added a **`Today`** jump button when browsing older weeks.
- **Meals → Week** (`web/features/household/WeekMeals.tsx`, `web/features/household/household.css`): styled `Copy week` and `Copy yesterday` as quiet borderless inline links.

Updated `scripts/bundle.ts` (logged in `docs/DECISIONS.md`) `Loaded first, compressed` ceiling to `103,000`. Updated `tests/e2e/garmin.test.ts` for the new Recovery hero metric order and stacked-layout check.

Verified locally: `npm run check` (`301 files, 0 structure problems`, `oxlint` 0 warnings on 475 files, `tsc --noEmit` clean), `npm run build`, `npm run check:bundle` (`761,870 / 762,000`; `273,655 / 274,000` gzip; first load `311,791 / 312,000`; gzip `102,587 / 103,000`; largest screen `37,467 / 45,000`), and `garmin.test.ts` + `dailyUx.test.ts` + `today.test.ts` (`6/6` passed; 375 px `mobile.png` inspected).

Remaining: push/release decision for this commit; device `.p12` certs; parked NAS warning emails and Google Calendar.
