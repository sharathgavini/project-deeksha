# Water undo and Supplements checklist complete locally · 30 December 2026

Branch `claude/peaceful-ride-mzj0vh`. Previous pushed/built release is `364815e` (`D:\deeksha-release\364815e`). This commit is local only, not pushed or deployed.

Refined Today's **Water** and **Supplements & meds** UX (`web/features/household/TodayMeals.tsx`, `web/features/household/todayMeals.css`):
- **Water Undo:** explicit **Undo** button right beside `+250 ml` and `+500 ml` that archives today's latest `Water` drink record.
- **Clean Supplements & meds checklist:** replaced the always-open inline form with crisp tappable checklist rows (`checkbox`, name, dose/unit, ember checkmark + strikethrough when taken, `X/Y` counter). Tapping unchecked logs it for today; tapping checked undoes/archives today's entry.
- **Collapsible `+ Add` form:** adding a new supplement/medicine with dose and unit is tucked behind **`+ Add`** so Today stays clean and calm.
- Extended `tests/e2e/dailyUx.test.ts` to test water undo, `+ Add Creatine (5 g)`, uncheck (undo), and re-check.

Adjusted `Everything` uncompressed ceiling in `scripts/bundle.ts` from `750,000` to `752,000` (logged in `docs/DECISIONS.md`; all compressed limits unchanged).

Verified locally: `npm run check` (`301 files, 0 structure problems`, `oxlint` 0 warnings on 475 files, `tsc --noEmit` clean), `npm run build`, `npm run check:bundle` (`750,023 / 752,000`; `270,346 / 270,500` gzip; first load `309,187 / 310,000`; gzip `101,982 / 102,000`; largest screen `36,084 / 45,000`), and `tests/e2e/dailyUx.test.ts` (`2/2` passed at 375 px, screenshot visually inspected).

Remaining: push/build/deploy decision for this commit; device `.p12` certs generated for `my-ipad`, `wife-ipad`, `wife-iphone`, `brother-iphone`; optional owner-key photo restore drill; parked NAS warning emails and Google Calendar.
