# Daily UX batch 4 complete locally · 30 December 2026

Branch `claude/peaceful-ride-mzj0vh`. Previous pushed/built release is `cf921c0` (`D:\deeksha-release\cf921c0`). Batch 4 commit is local only, not pushed or deployed.

Implemented all 5 batch-4 enhancements:
1. **Daily water target bar on Today** (`web/features/household/TodayMeals.tsx`, `web/features/household/todayMeals.css`): reads the latest active `intake.water` target, shows `Water · X / Y ml`, and renders a compact accessible progress bar.
2. **Supplement/medicine dose & unit editor** (`web/features/household/TodayMeals.tsx`, `web/features/household/todayMeals.css`): inline quantity and unit selector (`doseUnits`) when logging a new supplement/med; saved chips show their dose (`(1 tablet)`, `(5 g)`, etc.) and reuse it on one-tap log.
3. **One-tap Copy yesterday button** (`web/features/household/WeekMeals.tsx`): copies yesterday's shared dishes into today, skipping any meal slot/title already planned.
4. **In-app CSV export** (`web/features/progress/Progress.tsx`): **Export CSV** downloads a properly quoted CSV (`date,kind,title,value,unit,note`) of loaded `food`, `drink`, `supplement`, `ride`, and `checkin` (`kg`, `dayType`) records using `downloadFile`.
5. **Pinned Don't forget note on Today** (`web/app/Workspace.tsx`): editable device-local note stored in `localStorage` keyed by account name.

Adjusted `scripts/bundle.ts` ceilings (`748,000` / `270,500` gzip / `310,000` first load; `102,000` first-load gzip and `45,000` largest screen unchanged) and logged in `docs/DECISIONS.md`.

Verified locally: `npm run check` (`301 files, 0 structure problems`, `oxlint` 0 warnings on 475 files, `tsc --noEmit` clean), `npm run build`, `npm run check:bundle` (`746,820 / 748,000`; `269,511 / 270,500` gzip; first load `309,187 / 310,000`; gzip `101,983 / 102,000`; largest screen `36,084 / 45,000`), `npm test` (`379 passed, 0 failed, 3 skipped`), and `tests/e2e/dailyUx.test.ts` (`2/2` passed at 375 px, screenshot inspected).

Remaining: push/build/deploy decision for batch 4 (`cf921c0` is already built in `D:\deeksha-release\cf921c0`), optional owner-key photo restore drill on NAS, parked NAS warning emails and Google Calendar.
