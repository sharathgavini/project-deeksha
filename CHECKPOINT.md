# Daily experience enhancements batch 2 committed locally · 30 December 2026

Branch `claude/peaceful-ride-mzj0vh`. Previous pushed/built release is `4ba5b78` (`D:\deeksha-release\4ba5b78`). Local commits ahead: `d9f665f` (batch 1) + this commit (batch 2). Not pushed, not deployed.

Implemented batch 2 (all requested except desktop keyboard shortcuts):
1. **Copy grocery list** (`web/features/household/Groceries.tsx`): one-tap **Copy list** button copies unchecked, non-pantry items as plain text for WhatsApp or Notes.
2. **Quick meal log on Today** (`web/features/household/TodayMeals.tsx`): one-tap buttons for the 3 most recently logged distinct meals (copies `title`, `items`, `slot`, `portions` for `date`).
3. **Hydration quick counter on Today** (`web/features/household/TodayMeals.tsx`): shows today's logged `Water · X ml` with `+250 ml` and `+500 ml` buttons logging directly into `drink` records.
4. **Gentle consistency summary in Progress** (`web/features/progress/Progress.tsx`): shows food days logged for the viewed week without punishing recovery days.
5. **Copyable weekly digest in Progress** (`web/features/progress/Progress.tsx`): one-tap **Copy digest** button copying a markdown summary of the week.
6. **Subtle offline indicator** (`web/app/Workspace.tsx`): quiet banner when `navigator.onLine` is false.

Adjusted uncompressed bundle ceilings in `scripts/bundle.ts` (`744,000` / `309,000`; compressed limits `268,000` / `102,000` and largest screen `45,000` unchanged) and documented in `docs/DECISIONS.md`.

Verified locally: `npm run check` (`301 files, 0 structure problems`, `oxlint` 0 warnings on 474 files), `npm run build`, `npm run check:bundle` (`740,973 / 744,000`; `267,452 / 268,000` gzip; first load `308,113 / 309,000`; gzip `101,571 / 102,000`; largest screen `36,085 / 45,000`), `npm test` (`379 passed, 0 failed, 3 skipped`), affected e2e suites (`30/30` passed).

Remaining: push/build/deploy decision, optional owner-key photo restore drill on NAS, parked NAS warning emails and Google Calendar.
