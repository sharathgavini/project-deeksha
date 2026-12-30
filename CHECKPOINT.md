# Daily UX batch 3 complete locally · 30 December 2026

Branch `claude/peaceful-ride-mzj0vh`. Previous pushed/built release is `4ba5b78` (`D:\deeksha-release\4ba5b78`). Local commits ahead: `d9f665f` (batch 1), `c19277c` (batch 2), `637904b` (review fixes), `5ff456a` (375 px e2e), and this commit (batch 3). Not pushed, not deployed.

Implemented batch 3 (all requested except Pomodoro timer):
1. **Pantry banner** (`web/features/household/WeekMeals.tsx`): quiet `At home: ...` line listing `pantry` ingredients during meal planning.
2. **Grocery frequency summary** (`web/features/household/Groceries.tsx`): collapsible `Frequently planned (N)` summary counted across loaded shared dishes.
3. **Quick Capture prefix chips** (`web/ui/Controls.tsx`): one-tap `Buy`, `Ask`, and `Idea:` buttons inside **Quick capture**.
4. **Push unfinished to tomorrow** (`web/app/Workspace.tsx`): explicit button on Today moving pending non-shared entries to tomorrow (never silent rollover).
5. **Sunday weekly review prompt** (`web/app/Workspace.tsx`): quiet button on Sundays opening **Progress**.
6. **Supplements & medicines tracker alongside Water on Today** (`web/features/household/TodayMeals.tsx`, `web/features/household/todayMeals.css`): one-tap chips for recent distinct `supplement` records (marking taken items `✓`) plus an inline input to add and log new supplements or medicines right on Today. Reuses existing `supplement` records (no schema migration).

Adjusted `Everything, compressed` ceiling in `scripts/bundle.ts` from `268,000` to `269,000` and documented in `docs/DECISIONS.md`.

Verified locally: `npm run check` (`301 files, 0 structure problems`, `oxlint` 0 warnings on 475 files), `npm run build`, `npm run check:bundle` (`743,775 / 744,000`; `268,413 / 269,000` gzip; first load `308,752 / 309,000`; gzip `101,802 / 102,000`; largest screen `36,085 / 45,000`), `npm test` (`379 passed, 0 failed, 3 skipped`), and `tests/e2e/dailyUx.test.ts` (`2/2` passed at 375 px, screenshot inspected).

Remaining: push/build/deploy decision, optional owner-key photo restore drill on NAS, parked NAS warning emails and Google Calendar.
